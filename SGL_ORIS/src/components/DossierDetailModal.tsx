import React, { useState, useEffect } from 'react';
import { X, Download, Upload, FileText, Edit, Plus, Trash2, Save, AlertCircle } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { RegionsService, Region } from '../services/regionsService';
import { ServicesService, Service } from '../services/servicesService';
import { ClientsService, Client } from '../services/clientsService';
import { CategorieNatureService, CategorieNature } from '../services/categorieNatureService';
import { LibelleService, Libelle } from '../services/libelleService';
import { CategorieLibelleService, CategorieLibelle } from '../services/categorieLibelleService';
import { UOMService, UOM } from '../services/uomService';
import { ShippingDocumentsService, ShippingDocument } from '../services/shippingDocumentsService';
import { insertShippingDocuments } from '../services/shippingDocumentsInsert';
import FormModal from './FormModal';
import { DossierService } from '../services/dossierService';
import { supabase } from '../lib/supabase';
import Tabs from './Tabs';
import Skeleton from './Skeleton';
import { factureFournisseurService } from '../services/factureFournisseurService';
import BulletinModal from './facture-modals/BulletinModal';
import BoncaisseModal from './facture-modals/BoncaisseModal';
import FactureFournisseurModal from './facture-modals/FactureFournisseurModal';
import './Skeleton.css';
import './DossierDetailModal.css';
import SuiviDouanePanel from './SuiviDouanePanel';
import { getSuiviDouaneOverallProgress } from '../../../src/data/suiviDouaneFields';

interface DossierData {
  ID: number;
  "Numero dossier": string;
  "Numéro de grille": string;
  "date ouverture": string;
  "Date début estimé des opérations": string;
  "date preadvise"?: string;
  ETA?: string;
  ATA?: string;
  "Scope of work": string;
  "Mode de transport:": string;
  "Type de transport maritime"?: string;
  "details cargo": string;
  documentation: string;
  suivi_douane?: string;
  "Informations expéditeur": string;
  "Informations destinataire": string;
  "Information du fournisseur": string;
  "Planning et coordination": string;
}

interface GrilleFacturationData {
  id: number;
  code: string;
  type_source: string;
  reference_source: string;
  PO_number: string;
  po_number: string;
  bureau: string;
  devise: string;
  service_vendu: string;
  gestionnaire_dossier: string;
  mouvement: string;
  nature: string;
  categorie_nature: string;
  client: string;
  instruction_facturation: string;
  validation_commercial: string | null;
  validation_operation: string | null;
  validation_finances: string | null;
  validation_DG: string | null;
  debours: any;
  prestations: any;
  created_at: string;
  ttc_vente?: number;
  ttc_achat?: number;
  ttc_marge?: number;
}

interface DossierDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  dossierNumber: string;
}

// Fonctions utilitaires pour le calcul des TTC
const calculateTTCFromDeboursAndPrestations = (debours: any, prestations: any) => {
  let totalAchat = 0;
  let totalVente = 0;
  
  // Calculer les totaux depuis les debours
  if (debours) {
    try {
      const deboursArray = Array.isArray(debours) ? debours : (typeof debours === 'string' ? JSON.parse(debours) : debours);
      if (Array.isArray(deboursArray)) {
        totalAchat += deboursArray.reduce((sum: number, item: any) => sum + (item.TTC_ACHAT || 0), 0);
        totalVente += deboursArray.reduce((sum: number, item: any) => sum + (item.TTC_VENTE || 0), 0);
      }
    } catch (e) {
      console.warn('Erreur parsing debours:', e);
    }
  }
  
  // Calculer les totaux depuis les prestations
  if (prestations) {
    try {
      const prestationsArray = Array.isArray(prestations) ? prestations : (typeof prestations === 'string' ? JSON.parse(prestations) : prestations);
      if (Array.isArray(prestationsArray)) {
        totalAchat += prestationsArray.reduce((sum: number, item: any) => sum + (item.TTC_ACHAT || 0), 0);
        totalVente += prestationsArray.reduce((sum: number, item: any) => sum + (item.TTC_VENTE || 0), 0);
      }
    } catch (e) {
      console.warn('Erreur parsing prestations:', e);
    }
  }
  
  const marge = totalVente - totalAchat;
  
  return {
    achat: totalAchat,
    vente: totalVente,
    marge: marge
  };
};

// Fonction pour formater une chaîne avec première lettre majuscule
const capitalizeFirst = (str: string | null | undefined): string => {
  if (!str) return 'Non disponible';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

// Fonction pour formater les dates au format dd/mm/yyyy
const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return 'Non disponible';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  } catch {
    return dateString;
  }
};

// Fonction pour formater les montants avec séparateur de milliers et devise
const formatMontant = (montant: number, devise: string | null | undefined): string => {
  if (!montant || montant === 0) return 'Non disponible';
  
  const montantFormate = montant.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  
  return `${montantFormate} ${devise || ''}`;
};

// Composant pour afficher joliment les données JSON
const JsonDisplay: React.FC<{ data: any; label: string }> = ({ data, label }) => {
  if (!data) return <span>Aucun{label.toLowerCase()}</span>;
  
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return (
        <pre className="json-display">
          {JSON.stringify(parsed, null, 2)}
        </pre>
      );
    } catch {
      return <span>{data}</span>;
    }
  }
  
  return (
    <pre className="json-display">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
};

const DossierDetailModal: React.FC<DossierDetailModalProps> = ({ isOpen, onClose, dossierNumber }) => {
  // Animation CSS pour le spinner
  const spinnerStyle = `
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;

  const [dossierData, setDossierData] = useState<DossierData | null>(null);
  const [grilleData, setGrilleData] = useState<GrilleFacturationData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [numeroGrille, setNumeroGrille] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('Overview');
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [tempCargoData, setTempCargoData] = useState<string>('');
  const [shippingDocuments, setShippingDocuments] = useState<ShippingDocument[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [selectedDocuments, setSelectedDocuments] = useState<any[]>([]);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [documentToUpdate, setDocumentToUpdate] = useState<any>(null);

  // États pour le modal d'ajout de document
  const [showAddDocumentModal, setShowAddDocumentModal] = useState(false);
  const [newDocumentForm, setNewDocumentForm] = useState<{
    designation: string;
    modes_transport: string[];
    created_by: string;
  }>({
    designation: '',
    modes_transport: [],
    created_by: ''
  });
  const [submittingNewDocument, setSubmittingNewDocument] = useState(false);

  // États pour le formulaire de facturation
  const [factureForm, setFactureForm] = useState({
    numero_dossier: '',
    termes_facturation: '',
    statut: '',
    date_facturation: '',
    delai_facturation_jours: '',
    numero_facture: '',
    montant_facture_usd: '',
    date_validation: '',
    date_transmission_client: '',
    notes_facturation: '',
    pdf: null as File | null
  });
  const [factureSaved, setFactureSaved] = useState(false);
  const [savingFacture, setSavingFacture] = useState(false);
  const [existingFacture, setExistingFacture] = useState<any>(null);

  // États pour le formulaire de livraison
  const [isSavingLivraison, setIsSavingLivraison] = useState(false);
  const [hasExistingLivraison, setHasExistingLivraison] = useState(false);
  const [livraisonForm, setLivraisonForm] = useState({
    date_livraison: '',
    lieu_livraison: '',
    site_livraison: '',
    nom_receptionnaire: '',
    fonction: '',
    statut_livraison: '',
    quantite_livree: [] as any[],
    etat_marchandise: {
      endommagee: false,
      mouillee: false,
      dechiree: false,
      cartons_ecrases: false,
      colis_manquants: false,
      emballage_altere: false,
      scelle_conforme: false,
      scelle_non_conforme: false
    },
    commentaire: '',
    incident: 'non',
    detail_incident: '',
    documents: null as File | null,
    notes_livraison: ''
  });
  // Ajouter un état pour le fichier et les données du formulaire
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [tableFormData, setTableFormData] = useState<any[]>([]);
  
  // États pour l'édition des tableaux
  const [editableDebours, setEditableDebours] = useState<any[]>([]);
  const [editablePrestations, setEditablePrestations] = useState<any[]>([]);
  const [clotureDebours, setClotureDebours] = useState<any[]>([]);
  const [cloturePrestations, setCloturePrestations] = useState<any[]>([]);
  const [isRefreshingCloture, setIsRefreshingCloture] = useState(false);
  const [isDeboursCollapsed, setIsDeboursCollapsed] = useState(false);
  const [isPrestationsCollapsed, setIsPrestationsCollapsed] = useState(false);
  const [isEditingTables, setIsEditingTables] = useState(false);
  
  // État pour gérer les sous-onglets dans l'onglet Débours
  const [activeDeboursSubTab, setActiveDeboursSubTab] = useState<'fiche_financiere' | 'debours'>('fiche_financiere');
  
  // États pour les cases à cocher des débours
  const [selectedDebours, setSelectedDebours] = useState<Set<number>>(new Set());
  const [selectedType, setSelectedType] = useState<'facture_fournisseur' | 'bulletin' | 'bon_caisse'>('facture_fournisseur');
  
  // États pour les modaux
  const [showFactureFournisseurModal, setShowFactureFournisseurModal] = useState(false);
  const [showBulletinModal, setShowBulletinModal] = useState(false);
  const [showBoncaisseModal, setShowBoncaisseModal] = useState(false);
  
  // États pour les factures fournisseurs
  const [facturesFournisseurs, setFacturesFournisseurs] = useState<any[]>([]);
  const [loadingFactures, setLoadingFactures] = useState(false);
  const [facturesTotal, setFacturesTotal] = useState<Record<string, number>>({});
  
  // États pour les catégories collapsables dans l'onglet débours
  const [categoriesCollapsed, setCategoriesCollapsed] = useState({
    facturesFournisseurs: false,
    bulletinLiquidation: false,
    bonCaisse: false
  });
  
  // États pour les listes déroulantes
  const [libelles, setLibelles] = useState<Libelle[]>([]);
  const [prestations, setPrestations] = useState<Libelle[]>([]);
  const [categories, setCategories] = useState<CategorieLibelle[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  
  // États pour le formulaire de clôture
  const [clotureForm, setClotureForm] = useState({
    date_cloture: '',
    statut_cloture: '',
    notes_cloture: ''
  });

  // État pour le chargement lors de l'enregistrement de la clôture
  const [isSavingCloture, setIsSavingCloture] = useState(false);

  // État pour contrôler la visibilité du formulaire de clôture
  const [showClotureForm, setShowClotureForm] = useState(false);

  // État pour gérer l'édition dans l'onglet clôture
  const [isEditingCloture, setIsEditingCloture] = useState(false);
  const [clotureProgress, setClotureProgress] = useState(0);

  // État pour le modal de confirmation de clôture
  const [showClotureConfirmModal, setShowClotureConfirmModal] = useState(false);

  // Données de clôture
  const [clotureData, setClotureData] = useState<any>(null);

  // États pour vérifier la progression de chaque étape
  const hasOuvertureInfo = dossierData?.["date ouverture"] && dossierData?.["Numero dossier"];
  const hasOperationsInfo = dossierData?.["Date début estimé des opérations"] && dossierData?.["Scope of work"];
  const hasLivraisonInfo = hasExistingLivraison && livraisonForm.date_livraison;
  const hasClotureInfo = clotureData?.date_cloture;
  const hasFacturationInfo = existingFacture && existingFacture.date_facturation && existingFacture.montant_facture_usd;

  // Fonction pour formater les nombres avec des espaces comme séparateurs de milliers
  const formatNumber = (num: number): string => {
    return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };

  // Fonction pour déterminer les données à utiliser selon le contexte
  const getDeboursToDisplay = () => {
    // Si on est en mode édition, utiliser editableDebours
    if (isEditingTables) return editableDebours;
    
    // Si on a des données de cloture, les utiliser en priorité
    if (clotureData?.debours) {
      const clotureDebours = typeof clotureData.debours === 'string' ? JSON.parse(clotureData.debours) : clotureData.debours;
      console.log('📊 Utilisation des données de cloture pour les débours:', clotureDebours);
      return clotureDebours;
    }
    
    // Sinon, utiliser les données de grille_facturation
    if (grilleData?.debours) {
      const grilleDebours = typeof grilleData.debours === 'string' ? JSON.parse(grilleData.debours) : grilleData.debours;
      console.log('📊 Utilisation des données de grille pour les débours:', grilleDebours);
      return grilleDebours;
    }
    
    // Si aucune donnée disponible, retourner un tableau vide
    console.log('📊 Aucune donnée disponible pour les débours');
    return [];
  };
  
  const getPrestationsToDisplay = () => {
    // Si on est en mode édition, utiliser editablePrestations
    if (isEditingTables) return editablePrestations;
    
    // Si on a des données de cloture, les utiliser (vérifier si clotureData existe et a des prestation)
    if (clotureData?.prestation) {
      return editablePrestations.length > 0 ? editablePrestations : (typeof clotureData.prestation === 'string' ? JSON.parse(clotureData.prestation) : clotureData.prestation);
    }
    
    // Sinon, utiliser les données de grille_facturation
    if (grilleData?.prestations) {
      const grillePrestations = typeof grilleData.prestations === 'string' ? JSON.parse(grilleData.prestations) : grilleData.prestations;
      console.log('📊 Utilisation des données de grille pour les prestations:', grillePrestations);
      return grillePrestations;
    }
    
    // Si aucune donnée disponible, retourner un tableau vide
    console.log('📊 Aucune donnée disponible pour les prestations');
    return [];
  };

  // Parser les données de débours et prestations
  const parsedDebours = React.useMemo(() => {
    if (!grilleData?.debours) return [];
    try {
      return typeof grilleData.debours === 'string' ? JSON.parse(grilleData.debours) : grilleData.debours;
    } catch (e) {
      console.error('Error parsing debours:', e);
      return [];
    }
  }, [grilleData?.debours]);

  const parsedPrestations = React.useMemo(() => {
    if (!grilleData?.prestations) return [];
    try {
      return typeof grilleData.prestations === 'string' ? JSON.parse(grilleData.prestations) : grilleData.prestations;
    } catch (e) {
      console.error('Error parsing prestations:', e);
      return [];
    }
  }, [grilleData?.prestations]);

  // Fonction pour charger les listes déroulantes
  const loadListsData = async () => {
    if (loadingLists) return;
    
    setLoadingLists(true);
    try {
      const [allLibelles, categoriesData, uomsData] = await Promise.all([
        LibelleService.getAllLibelles(),
        CategorieLibelleService.getAllCategories(),
        UOMService.getAllUOM()
      ]);
      
      // Filtrer les libellés par catégorie
      const deboursList = allLibelles.filter(libelle => 
        !libelle.Categorie || libelle.Categorie.toLowerCase() !== 'prestation'
      );
      
      const prestationsList = allLibelles.filter(libelle => 
        libelle.Categorie && libelle.Categorie.toLowerCase() === 'prestation'
      );
      
      setLibelles(deboursList);
      setPrestations(prestationsList);
      setCategories(categoriesData);
      setUoms(uomsData);
    } catch (error) {
      console.error('Erreur lors du chargement des listes:', error);
    } finally {
      setLoadingLists(false);
    }
  };

  // Charger les listes au montage du composant
  useEffect(() => {
    loadListsData();
  }, []);

  // Charger les factures fournisseurs quand le dossier change
  useEffect(() => {
    if (dossierNumber && isOpen) {
      loadFacturesFournisseurs();
    }
  }, [dossierNumber, isOpen]);

  // Fonctions pour gérer l'édition des tableaux
  const getAvailableLibelles = (currentIndex: number, forDebours: boolean = true) => {
    const currentList = forDebours ? editableDebours : editablePrestations;
    const sourceLibelles = forDebours ? libelles : prestations;
    
    // Récupérer tous les libellés déjà sélectionnés (sauf la ligne actuelle)
    const selectedLibelles = currentList
      .map((item, index) => index !== currentIndex ? (forDebours ? item.DÉBOURS : item.PRESTATION) : null)
      .filter(Boolean);
    
    // Filtrer les libellés pour exclure ceux déjà sélectionnés
    return sourceLibelles.filter(libelle => !selectedLibelles.includes(libelle.charge));
  };

  const startEditingTables = () => {
    setIsEditingTables(true);
    
    // Activer l'édition du formulaire de clôture (pas dans un modal)
    setIsEditingCloture(true);
    
    // Pré-remplir le formulaire avec les données existantes de clotureData
    if (clotureData) {
      setClotureForm({
        date_cloture: clotureData.date_cloture || '',
        statut_cloture: clotureData.statut_cloture || '',
        notes_cloture: clotureData.notes_cloture || ''
      });
    } else {
      // Réinitialiser si pas de données de clôture
      setClotureForm({
        date_cloture: '',
        statut_cloture: '',
        notes_cloture: ''
      });
    }
    
    // S'assurer que tous les débours ont tous les champs nécessaires
    const completeDebours = parsedDebours.map((debours: any) => ({
      ...debours, // D'abord copier tous les champs existants
      "DÉBOURS": debours["DÉBOURS"] || "",
      "CATÉGORIE": debours["CATÉGORIE"] || "",
      "UOM": debours["UOM"] || "",
      "QTÉ": debours["QTÉ"] || 0,
      "PU_ACHAT": debours["PU_ACHAT"] || 0,
      "PU_VENTE": debours["PU_VENTE"] || 0,
      "TTC_ACHAT": debours["TTC_ACHAT"] || 0,
      "TTC_VENTE": debours["TTC_VENTE"] || 0,
      "TVA": debours["TVA"] || false,
      "C_QTÉ": debours["C_QTÉ"] || debours["Q"] || 0,
      "C_PU_ACHAT": debours["C_PU_ACHAT"] || 0,
      "C_PU_VENTE": debours["C_PU_VENTE"] || 0,
      "C_TTC_ACHAT": debours["C_TTC_ACHAT"] || 0,
      "C_TTC_VENTE": debours["C_TTC_VENTE"] || 0,
      "ECART_ACHAT": (debours["TTC_ACHAT"] || 0) - (debours["C_TTC_ACHAT"] || 0),
      "ECART_VENTE": (debours["C_TTC_VENTE"] || 0) - (debours["TTC_VENTE"] || 0),
      "num": debours["num"] || 0,
      "MARGE": (debours["TTC_VENTE"] || 0) - (debours["TTC_ACHAT"] || 0)
    }));
    
    setEditableDebours(completeDebours);
    
    // S'assurer que toutes les prestations ont tous les champs nécessaires
    const completePrestations = parsedPrestations.map((prestation: any) => ({
      ...prestation, // D'abord copier tous les champs existants
      "PRESTATION": prestation["PRESTATION"] || "",
      "CATÉGORIE": prestation["CATÉGORIE"] || "",
      "UOM": prestation["UOM"] || "",
      "TVA": prestation["TVA"] || false,
      "QTÉ": prestation["QTÉ"] || 0,
      "PU_ACHAT": prestation["PU_ACHAT"] || 0,
      "PU_VENTE": prestation["PU_VENTE"] || 0,
      "TTC_ACHAT": prestation["TTC_ACHAT"] || 0,
      "TTC_VENTE": prestation["TTC_VENTE"] || 0,
      "C_QTÉ": prestation["C_QTÉ"] || 0,
      "C_PU_ACHAT": prestation["C_PU_ACHAT"] || 0,
      "C_PU_VENTE": prestation["C_PU_VENTE"] || 0,
      "C_TTC_ACHAT": prestation["C_TTC_ACHAT"] || 0,
      "C_TTC_VENTE": prestation["C_TTC_VENTE"] || 0,
      "ECART_ACHAT": (prestation["TTC_ACHAT"] || 0) - (prestation["C_TTC_ACHAT"] || 0),
      "ECART_VENTE": (prestation["C_TTC_VENTE"] || 0) - (prestation["TTC_VENTE"] || 0)
    }));
    
    setEditablePrestations(completePrestations);
  };

  const cancelEditingTables = () => {
    setIsEditingTables(false);
    
    // Restaurer les données depuis la source appropriée (clôture ou grille)
    if (clotureData?.debours) {
      // Si on a des données de clôture, les restaurer depuis là
      const clotureDebours = typeof clotureData.debours === 'string' 
        ? JSON.parse(clotureData.debours) 
        : clotureData.debours;
      setEditableDebours(clotureDebours);
    } else {
      // Sinon, restaurer depuis la grille
      if (grilleData?.debours) {
        const grilleDebours = typeof grilleData.debours === 'string' 
          ? JSON.parse(grilleData.debours) 
          : grilleData.debours;
        setEditableDebours(grilleDebours);
      } else {
        setEditableDebours([]);
      }
    }
    
    if (clotureData?.prestation) {
      // Si on a des données de clôture, les restaurer depuis là
      const cloturePrestations = typeof clotureData.prestation === 'string' 
        ? JSON.parse(clotureData.prestation) 
        : clotureData.prestation;
      setEditablePrestations(cloturePrestations);
    } else {
      if (grilleData?.prestations) {
        const grillePrestations = typeof grilleData.prestations === 'string' 
          ? JSON.parse(grilleData.prestations) 
          : grilleData.prestations;
        setEditablePrestations(grillePrestations);
      } else {
        setEditablePrestations([]);
      }
    }
    
    // NE PAS modifier la progression de clôture - garder l'état actuel
  };

  const saveTableEdits = async () => {
    try {
      setIsSaving(true);
      
      // Mettre à jour grilleData avec les nouvelles données
      const updatedGrilleData: GrilleFacturationData = {
        id: grilleData?.id || 0,
        code: grilleData?.code || '',
        type_source: grilleData?.type_source || '',
        reference_source: grilleData?.reference_source || '',
        PO_number: grilleData?.PO_number || '',
        po_number: grilleData?.po_number || '',
        bureau: grilleData?.bureau || '',
        devise: grilleData?.devise || '',
        service_vendu: grilleData?.service_vendu || '',
        gestionnaire_dossier: grilleData?.gestionnaire_dossier || '',
        mouvement: grilleData?.mouvement || '',
        nature: grilleData?.nature || '',
        categorie_nature: grilleData?.categorie_nature || '',
        client: grilleData?.client || '',
        instruction_facturation: grilleData?.instruction_facturation || '',
        validation_commercial: grilleData?.validation_commercial || null,
        validation_operation: grilleData?.validation_operation || null,
        validation_finances: grilleData?.validation_finances || null,
        validation_DG: grilleData?.validation_DG || null,
        debours: editableDebours,
        prestations: editablePrestations,
        created_at: grilleData?.created_at || new Date().toISOString(),
        ttc_vente: grilleData?.ttc_vente,
        ttc_achat: grilleData?.ttc_achat,
        updated_at: new Date().toISOString()
      };

      // Appeler l'API pour mettre à jour la table grille
      const response = await fetch('/api/grille', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedGrilleData)
      });

      if (!response.ok) {
        throw new Error('Failed to update grille data');
      }

      const result = await response.json();
      setGrilleData(result);
      
      // Réinitialiser les états d'édition
      setIsEditingTables(false);
      setEditableDebours([]);
      setEditablePrestations([]);
      
    } catch (error) {
      console.error('Error saving table edits:', error);
      alert('Erreur lors de la sauvegarde des modifications');
    } finally {
      setIsSaving(false);
    }
  };

  const saveToClotureTable = async () => {
    try {
      setIsSaving(true); // 4. Ouvrir le spinner
      
      // Utiliser les données complètes avec toutes les colonnes (y compris clôture et écart)
      const deboursData = getDeboursToDisplay();
      const prestationsData = getPrestationsToDisplay();
      
      // 1. Mettre les données du tableau Débours Opérationnel en JSON (toutes les colonnes)
      const deboursJson = JSON.stringify(deboursData);
      
      // 2. Mettre les données du tableau Prestations en JSON (toutes les colonnes)
      const prestationJson = JSON.stringify(prestationsData);
      
      // 3. Récupérer le numéro de dossier (le vrai numéro de dossier, pas le numéro de grille)
      const numeroDossier = dossierNumber;
      
      console.log('📋 Données complètes à sauvegarder:', {
        numero_dossier: numeroDossier,
        debours: deboursJson,
        prestation: prestationJson
      });
      
      console.log('🔍 Débours avec colonnes de clôture:', deboursData);
      console.log('🔍 Prestations avec colonnes de clôture:', prestationsData);

      // 5. Vérifier si le numéro de dossier existe déjà dans la table cloture
      let existingRecord = null;
      
      try {
        console.log('🔍 Vérification si le dossier existe déjà dans Supabase...');
        
        // Vérification directe dans Supabase
        const { data: existingData, error: checkError } = await supabase
          .from('cloture')
          .select('*')
          .eq('numero_dossier', numeroDossier)
          .single();
          
        if (checkError && checkError.code !== 'PGRST116') { // PGRST116 = no rows returned
          throw checkError;
        }
        
        existingRecord = existingData;
        console.log('📝 Résultat vérification:', existingRecord ? 'Dossier existe déjà' : 'Nouveau dossier');
        
      } catch (checkError) {
        console.warn('⚠️ Erreur lors de la vérification:', checkError);
        existingRecord = null; // En cas d'erreur, on suppose que c'est nouveau
      }

      let successMessage;
      
      if (existingRecord) {
        // MISE À JOUR : seulement les colonnes debours et prestation
        console.log('🔄 Mise à jour du dossier existant dans Supabase...');
        
        const { data: updateData, error: updateError } = await supabase
          .from('cloture')
          .update({
            debours: deboursJson,
            prestation: prestationJson,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingRecord.id)
          .select();
          
        if (updateError) {
          throw updateError;
        }
        
        console.log('✅ Mise à jour réussie:', updateData);
        successMessage = 'Données mises à jour avec succès !';
        
      } else {
        // INSERTION : nouvel enregistrement
        console.log('➕ Création d\'un nouvel enregistrement dans Supabase...');
        
        const { data: insertData, error: insertError } = await supabase
          .from('cloture')
          .insert({
            numero_dossier: numeroDossier,
            debours: deboursJson,
            prestation: prestationJson,
            created_at: new Date().toISOString()
          })
          .select();
          
        if (insertError) {
          throw insertError;
        }
        
        console.log('✅ Insertion réussie:', insertData);
        successMessage = 'Données sauvegardées avec succès !';
      }
      
      // Mettre à jour la progression à 25%
      setClotureProgress(25);
      
      // Mettre à jour les états cloture avec les nouvelles données sauvegardées
      setClotureDebours(deboursData);
      setCloturePrestations(prestationsData);
      
      // Recharger les données depuis Supabase après sauvegarde
      console.log('🔄 Rechargement des données de cloture depuis Supabase...');
      
      try {
        // Recharger UNIQUEMENT les données de cloture pour les tableaux
        const { data: clotureData, error: clotureError } = await supabase
          .from('cloture')
          .select('*')
          .eq('numero_dossier', numeroDossier)
          .single();
          
        if (!clotureError && clotureData) {
          console.log('✅ Données cloture rechargées:', clotureData);
          
          // Mettre à jour les données affichées avec celles de Supabase
          if (clotureData.debours) {
            const reloadedDebours = typeof clotureData.debours === 'string' 
              ? JSON.parse(clotureData.debours) 
              : clotureData.debours;
            setEditableDebours(reloadedDebours);
            console.log('📊 Débours rechargés depuis cloture:', reloadedDebours);
          }
          
          if (clotureData.prestation) {
            const reloadedPrestations = typeof clotureData.prestation === 'string' 
              ? JSON.parse(clotureData.prestation) 
              : clotureData.prestation;
            setEditablePrestations(reloadedPrestations);
            console.log('📊 Prestations rechargées depuis cloture:', reloadedPrestations);
          }
          
          // Mettre à jour la progression selon les données rechargées
          if (clotureData.date_cloture && clotureData.statut_cloture) {
            setClotureProgress(100); // Formulaire complété
            // setShowClotureForm(true); // NE PAS ouvrir le modal automatiquement
          } else if (clotureData.debours && clotureData.prestation) {
            setClotureProgress(25); // Données sauvegardées
          }
          
          // METTRE À JOUR les données de cloture pour parsed* (si elles existent)
          // Note: parsedDebours et parsedPrestations sont des constantes useMemo, on ne peut pas les modifier directement
          // On les met à jour via les états si nécessaire
        }
        
      } catch (reloadError) {
        console.warn('⚠️ Erreur lors du rechargement:', reloadError);
      }
      
      // Afficher le message de succès approprié
      alert(successMessage);
      
    } catch (error) {
      console.error('❌ Erreur lors de la sauvegarde dans Supabase:', error);
      alert(`Erreur lors de la sauvegarde: ${error.message || error}`);
    } finally {
      setIsSaving(false); // 6. Enlever le spinner
      
      // 6. Fermer le mode édition
      setIsEditingCloture(false);
      cancelEditingTables();
    }
  };

  const updateDeboursField = (index: number, field: string, value: any) => {
    const updated = [...editableDebours];
    // Préserver tous les champs existants et ne modifier que le champ spécifié
    updated[index] = { ...updated[index], [field]: value };
    
    // Recalculer les TTC uniquement si PU, QTÉ ou TVA est modifié
    if (field === 'PU_ACHAT' || field === 'PU_VENTE' || field === 'QTÉ' || field === 'TVA') {
      const qte = updated[index].QTÉ || 0;
      const puAchat = updated[index].PU_ACHAT || 0;
      const puVente = updated[index].PU_VENTE || 0;
      const hasTVA = updated[index].TVA || false;
      
      // Recalculer les TTC en préservant les autres champs
      updated[index] = {
        ...updated[index],
        TTC_ACHAT: hasTVA ? qte * puAchat * 1.16 : qte * puAchat,
        TTC_VENTE: hasTVA ? qte * puVente * 1.16 : qte * puVente
      };
    }
    
    // Recalculer les TTC de clôture si C_PU ou C_QTÉ est modifié
    if (field === 'C_PU_ACHAT' || field === 'C_PU_VENTE' || field === 'C_QTÉ' || field === 'TVA') {
      const c_qte = updated[index].C_QTÉ || 0;
      const c_puAchat = updated[index].C_PU_ACHAT || 0;
      const c_puVente = updated[index].C_PU_VENTE || 0;
      const hasTVA = updated[index].TVA || false;
      
      // Recalculer les C_TTC en préservant tous les autres champs
      updated[index] = {
        ...updated[index],
        C_TTC_ACHAT: hasTVA ? c_qte * c_puAchat * 1.16 : c_qte * c_puAchat,
        C_TTC_VENTE: hasTVA ? c_qte * c_puVente * 1.16 : c_qte * c_puVente
      };
    }
    
    setEditableDebours(updated);
  };

  const updatePrestationField = (index: number, field: string, value: any) => {
    const updated = [...editablePrestations];
    // Préserver tous les champs existants et ne modifier que le champ spécifié
    updated[index] = { ...updated[index], [field]: value };
    
    // Recalculer les TTC uniquement si PU, QTÉ ou TVA est modifié
    if (field === 'PU_ACHAT' || field === 'PU_VENTE' || field === 'QTÉ' || field === 'TVA') {
      const qte = updated[index].QTÉ || 0;
      const puAchat = updated[index].PU_ACHAT || 0;
      const puVente = updated[index].PU_VENTE || 0;
      const hasTVA = updated[index].TVA || false;
      
      // Recalculer les TTC en préservant les autres champs
      updated[index] = {
        ...updated[index],
        TTC_ACHAT: hasTVA ? qte * puAchat * 1.16 : qte * puAchat,
        TTC_VENTE: hasTVA ? qte * puVente * 1.16 : qte * puVente
      };
    }
    
    // Recalculer les TTC de clôture si C_PU ou C_QTÉ est modifié
    if (field === 'C_PU_ACHAT' || field === 'C_PU_VENTE' || field === 'C_QTÉ' || field === 'TVA') {
      const c_qte = updated[index].C_QTÉ || 0;
      const c_puAchat = updated[index].C_PU_ACHAT || 0;
      const c_puVente = updated[index].C_PU_VENTE || 0;
      const hasTVA = updated[index].TVA || false;
      
      // Recalculer les C_TTC en préservant tous les autres champs
      updated[index] = {
        ...updated[index],
        C_TTC_ACHAT: hasTVA ? c_qte * c_puAchat * 1.16 : c_qte * c_puAchat,
        C_TTC_VENTE: hasTVA ? c_qte * c_puVente * 1.16 : c_qte * c_puVente
      };
    }
    
    setEditablePrestations(updated);
  };

  const addDeboursRow = () => {
    const nextNum = editableDebours.length > 0 ? Math.max(...editableDebours.map(d => d.num || 0)) + 1 : 1;
    const newRow = {
      "DÉBOURS": "",
      "CATÉGORIE": "",
      "UOM": "",
      "QTÉ": 0,
      "PU_ACHAT": 0,
      "PU_VENTE": 0,
      "TTC_ACHAT": 0,
      "TTC_VENTE": 0,
      "TVA": false,
      "C_QTÉ": 0,
      "C_PU_ACHAT": 0,
      "C_PU_VENTE": 0,
      "C_TTC_ACHAT": 0,
      "C_TTC_VENTE": 0,
      "ECART_ACHAT": 0,
      "ECART_VENTE": 0,
      "num": nextNum,
      "MARGE": 0
    };
    setEditableDebours([...editableDebours, newRow]);
  };

  const addPrestationRow = () => {
    const newRow = {
      "PRESTATION": "",
      "CATÉGORIE": "",
      "UOM": "",
      "TVA": false,
      "QTÉ": 0,
      "PU_ACHAT": 0,
      "PU_VENTE": 0,
      "TTC_ACHAT": 0,
      "TTC_VENTE": 0,
      "C_QTÉ": 0,
      "C_PU_ACHAT": 0,
      "C_PU_VENTE": 0,
      "C_TTC_ACHAT": 0,
      "C_TTC_VENTE": 0,
      "ECART_ACHAT": 0,
      "ECART_VENTE": 0
    };
    setEditablePrestations([...editablePrestations, newRow]);
  };

  const deleteDeboursRow = (index: number) => {
    setEditableDebours(editableDebours.filter((_, i) => i !== index));
  };

  const deletePrestationRow = (index: number) => {
    setEditablePrestations(editablePrestations.filter((_, i) => i !== index));
  };

  // Fonctions pour gérer les cases à cocher des débours
  const toggleDeboursSelection = (index: number) => {
    const newSelection = new Set(selectedDebours);
    if (newSelection.has(index)) {
      newSelection.delete(index);
    } else {
      newSelection.add(index);
    }
    setSelectedDebours(newSelection);
  };

  const validateSelection = () => {
    switch (selectedType) {
      case 'facture_fournisseur':
        setShowFactureFournisseurModal(true);
        break;
      case 'bulletin':
        setShowBulletinModal(true);
        break;
      case 'bon_caisse':
        setShowBoncaisseModal(true);
        break;
    }
  };

  // Fonctions pour gérer les factures fournisseurs
  const loadFacturesFournisseurs = async () => {
    if (!dossierNumber) return;
    
    setLoadingFactures(true);
    try {
      const factures = await factureFournisseurService.getByNumeroDossier(dossierNumber);
      setFacturesFournisseurs(factures);
      
      // Calculer le total par devise
      const totals = await factureFournisseurService.getTotalByNumeroDossier(dossierNumber);
      setFacturesTotal(totals);
    } catch (error) {
      console.error('Erreur lors du chargement des factures fournisseurs:', error);
    } finally {
      setLoadingFactures(false);
    }
  };

  const toggleCategory = (category: keyof typeof categoriesCollapsed) => {
    setCategoriesCollapsed(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  const handleFactureSuccess = () => {
    console.log('🔄 handleFactureSuccess appelé');
    loadFacturesFournisseurs();
    
    // Recharger aussi les données de cloture pour mettre à jour l'affichage des débours
    if (dossierNumber) {
      console.log('📊 Rechargement des données du dossier:', dossierNumber);
      
      // Recharger immédiatement les données de cloture
      supabase
        .from('cloture')
        .select('*')
        .eq('numero_dossier', dossierNumber)
        .single()
        .then(({ data, error }) => {
          if (!error && data) {
            console.log('📊 Données de cloture rechargées:', data);
            setClotureData(data);
            
            // Mettre à jour editableDebours avec les nouvelles données
            if (data.debours) {
              const clotureDebours = typeof data.debours === 'string' 
                ? JSON.parse(data.debours) 
                : data.debours;
              setEditableDebours(clotureDebours);
              console.log('📊 editableDebours mis à jour:', clotureDebours);
            }
          }
        });
      
      // Recharger toutes les données pour la cohérence
      fetchDossierData();
    }
  };

  // Calculer le pourcentage de progression des documents
  const calculateDocumentProgress = () => {
    if (!dossierData?.documentation) return 0;
    
    try {
      const documentation = JSON.parse(dossierData.documentation);
      if (!Array.isArray(documentation) || documentation.length === 0) return 0;
      
      let totalFields = 0;
      let filledFields = 0;
      
      // Collecter tous les champs uniques de tous les documents
      const allFields = new Set<string>();
      documentation.forEach(doc => {
        if (doc && typeof doc === 'object') {
          Object.keys(doc).forEach(key => {
            // Exclure l'ID du calcul car il est technique
            if (key !== 'id') {
              allFields.add(key);
            }
          });
        }
      });
      
      // Pour chaque document, vérifier tous les champs possibles
      documentation.forEach(doc => {
        if (doc && typeof doc === 'object') {
          allFields.forEach(field => {
            totalFields++;
            const value = doc[field];
            // Un champ est considéré comme rempli s'il n'est pas null, undefined, ou vide
            if (value !== null && value !== undefined && value !== '') {
              filledFields++;
            }
          });
        }
      });
      
      return totalFields > 0 ? Math.round((filledFields / totalFields) * 100) : 0;
    } catch (error) {
      console.error('Erreur lors du calcul de la progression:', error);
      return 0;
    }
  };

  const documentProgress = calculateDocumentProgress();

  const suiviDouaneTabProgress = React.useMemo(() => {
    return getSuiviDouaneOverallProgress(dossierData?.suivi_douane);
  }, [dossierData?.suivi_douane]);

  // Calculer le pourcentage de progression de la facturation
  const calculateFacturationProgress = () => {
    const fields = [
      'termes_facturation',
      'statut', 
      'date_facturation',
      'delai_facturation_jours',
      'numero_facture',
      'montant_facture_usd',
      'date_validation',
      'date_transmission_client',
      'notes_facturation'
    ];
    
    let filledFields = 0;
    fields.forEach(field => {
      const value = factureForm[field as keyof typeof factureForm];
      if (value !== null && value !== undefined && value !== '') {
        filledFields++;
      }
    });
    
    // Ajout du PDF dans le calcul
    if (factureForm.pdf) {
      filledFields++;
    }
    
    return Math.round((filledFields / (fields.length + 1)) * 100);
  };

  const facturationProgress = calculateFacturationProgress();

  // Fonctions de gestion du formulaire de facturation
  const handleFactureChange = (field: string, value: any) => {
    setFactureForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleFacturePDFChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFactureForm(prev => ({
      ...prev,
      pdf: file
    }));
  };

  const handleFactureReset = () => {
    setFactureForm({
      numero_dossier: dossierNumber || '',
      termes_facturation: '',
      statut: '',
      date_facturation: '',
      delai_facturation_jours: '',
      numero_facture: '',
      montant_facture_usd: '',
      date_validation: '',
      date_transmission_client: '',
      notes_facturation: '',
      pdf: null
    });
  };

  // Fonction pour activer le mode édition
  const handleFactureEdit = () => {
    setFactureSaved(false);
  };

  // Fonction pour mettre à jour une facture existante
  const handleFactureUpdate = async () => {
    if (!dossierNumber) {
      alert('Aucun dossier sélectionné');
      return;
    }

    // Validation basique
    if (!factureForm.numero_facture || !factureForm.montant_facture_usd) {
      alert('Veuillez remplir au moins le numéro de facture et le montant');
      return;
    }

    setSavingFacture(true);

    try {
      // Préparation des données pour la mise à jour
      const factureData = {
        termes_facturation: factureForm.termes_facturation || null,
        statut: factureForm.statut || null,
        date_facturation: factureForm.date_facturation || null,
        delai_facturation_jours: factureForm.delai_facturation_jours ? parseInt(factureForm.delai_facturation_jours.toString()) : null,
        numero_facture: factureForm.numero_facture,
        montant_facture_usd: parseFloat(factureForm.montant_facture_usd.toString()),
        date_validation: factureForm.date_validation || null,
        date_transmission_client: factureForm.date_transmission_client || null,
        notes_facturation: factureForm.notes_facturation || null
      };

      console.log('Données de facture à mettre à jour:', factureData);

      // Mise à jour dans la table facture
      const { data, error } = await supabase
        .from('facture')
        .update(factureData)
        .eq('numero_dossier', dossierNumber)
        .select();

      if (error) {
        console.error('Erreur Supabase:', error);
        throw error;
      }

      console.log('Facture mise à jour avec succès:', data);
      alert('Facture mise à jour avec succès!');
      
      // Marquer comme sauvegardé pour désactiver les champs
      setFactureSaved(true);
      
      // Recharger les données pour mettre à jour l'affichage
      await fetchExistingFacture();
      
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la facture:', error);
      alert('Erreur lors de la mise à jour de la facture: ' + (error as Error).message);
    } finally {
      setSavingFacture(false);
    }
  };

  const handleFactureSave = async () => {
    if (!dossierNumber) {
      alert('Aucun dossier sélectionné');
      return;
    }

    // Validation basique
    if (!factureForm.numero_facture || !factureForm.montant_facture_usd) {
      alert('Veuillez remplir au moins le numéro de facture et le montant');
      return;
    }

    setSavingFacture(true);

    try {
      // Préparation des données pour l'insertion
      const factureData = {
        numero_dossier: factureForm.numero_dossier,
        termes_facturation: factureForm.termes_facturation || null,
        statut: factureForm.statut || null,
        date_facturation: factureForm.date_facturation || null,
        delai_facturation_jours: factureForm.delai_facturation_jours ? parseInt(factureForm.delai_facturation_jours.toString()) : null,
        numero_facture: factureForm.numero_facture,
        montant_facture_usd: parseFloat(factureForm.montant_facture_usd.toString()),
        date_validation: factureForm.date_validation || null,
        date_transmission_client: factureForm.date_transmission_client || null,
        notes_facturation: factureForm.notes_facturation || null
      };

      console.log('Données de facture à enregistrer:', factureData);

      // Insertion réelle dans la table facture
      const { data, error } = await supabase
        .from('facture')
        .insert([factureData])
        .select();

      if (error) {
        console.error('Erreur Supabase:', error);
        throw error;
      }

      console.log('Facture enregistrée avec succès:', data);
      alert('Facture enregistrée avec succès!');
      
      // Marquer comme sauvegardé pour désactiver les champs
      setFactureSaved(true);
      
    } catch (error) {
      console.error('Erreur lors de l\'enregistrement de la facture:', error);
      alert('Erreur lors de l\'enregistrement de la facture: ' + (error as Error).message);
    } finally {
      setSavingFacture(false);
    }
  };

  // Fonction pour charger les données de facture existantes
  const fetchExistingFacture = async () => {
    if (!dossierNumber) return;
    
    try {
      const { data: factureData, error } = await supabase
        .from('facture')
        .select('*')
        .eq('numero_dossier', dossierNumber)
        .single();
      
      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('Erreur lors du chargement de la facture:', error);
        return;
      }
      
      if (factureData) {
        console.log('Facture existante trouvée:', factureData);
        
        // Stocker les données de la facture existante
        setExistingFacture(factureData);
        
        // Remplir le formulaire avec les données existantes
        setFactureForm({
          numero_dossier: factureData.numero_dossier,
          termes_facturation: factureData.termes_facturation || '',
          statut: factureData.statut || '',
          date_facturation: factureData.date_facturation || '',
          delai_facturation_jours: factureData.delai_facturation_jours?.toString() || '',
          numero_facture: factureData.numero_facture || '',
          montant_facture_usd: factureData.montant_facture_usd?.toString() || '',
          date_validation: factureData.date_validation || '',
          date_transmission_client: factureData.date_transmission_client || '',
          notes_facturation: factureData.notes_facturation || '',
          pdf: null // Le PDF n'est pas récupéré depuis la base pour l'instant
        });
        
        // Marquer comme sauvegardé pour désactiver les champs
        setFactureSaved(true);
      } else {
        console.log('Aucune facture existante pour ce dossier');
        // Réinitialiser les données si aucune facture n'existe
        setExistingFacture(null);
        setFactureForm(prev => ({
          ...prev,
          numero_dossier: dossierNumber
        }));
        setFactureSaved(false);
      }
    } catch (error) {
      console.error('Erreur lors du chargement de la facture:', error);
    }
  };

  // Fonction pour charger les données de livraison existantes
  const fetchExistingLivraison = async () => {
    if (!dossierNumber) return;
    
    try {
      const { data: livraisonData, error } = await supabase
        .from('livraison')
        .select('*')
        .eq('id_dossier', dossierNumber)
        .single();
      
      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('Erreur lors du chargement de la livraison:', error);
        return;
      }
      
      if (livraisonData) {
        // Parser les données
        const quantiteLivree = typeof livraisonData.quantite_livree === 'string' 
          ? JSON.parse(livraisonData.quantite_livree) 
          : livraisonData.quantite_livree || [];
        
        // Parser l'état marchandise
        const etatMarchandiseObj: Record<string, boolean> = {};
        if (livraisonData.etat_marchandise) {
          const etats = livraisonData.etat_marchandise.split(', ');
          etats.forEach((etat: string) => {
            const key = etat.toLowerCase().replace(/ /g, '_');
            etatMarchandiseObj[key] = true;
          });
        }
        
        // Mettre à jour le formulaire
        setLivraisonForm({
          date_livraison: livraisonData.date_livraison || '',
          lieu_livraison: livraisonData.lieu_livraison || '',
          site_livraison: livraisonData.site_livraison || '',
          nom_receptionnaire: livraisonData.nom_receptionnaire || '',
          fonction: livraisonData.fonction || '',
          statut_livraison: livraisonData.statut_livraison || '',
          quantite_livree: quantiteLivree.length > 0 ? quantiteLivree : [{
            prevue: '',
            livre: '',
            date_pod: '',
            pod: ''
          }],
          etat_marchandise: {
            conforme: etatMarchandiseObj.conforme || false,
            endommagee: etatMarchandiseObj.endommagee || false,
            mouillee: etatMarchandiseObj.mouillee || false,
            dechiree: etatMarchandiseObj.dechiree || false,
            cartons_ecrases: etatMarchandiseObj.cartons_ecrases || false,
            colis_manquants: etatMarchandiseObj.colis_manquants || false,
            emballage_altere: etatMarchandiseObj.emballage_altere || false,
            scelle_conforme: etatMarchandiseObj.scelle_conforme || false,
            scelle_non_conforme: etatMarchandiseObj.scelle_non_conforme || false
          },
          commentaire: livraisonData.commentaire || '',
          incident: livraisonData.incident || 'non',
          detail_incident: livraisonData.detail_incident || '',
          documents: null
        });
        
        setHasExistingLivraison(true);
        setIsLivraisonSaved(true);
      }
    } catch (error) {
      console.error('Erreur lors du chargement de la livraison:', error);
    }
  };

  // Fonction pour gérer l'ajout/suppression de lignes de quantité
  const gererLignesQuantite = (index: number, champ: string, valeur: string) => {
    if (isLivraisonSaved) return;
    
    const newQuantite = [...livraisonForm.quantite_livree];
    newQuantite[index] = {...newQuantite[index], [champ]: valeur};
    
    // Si le champ prévu est modifié
    if (champ === 'prevue') {
      const prevue = parseFloat(valeur) || 0;
      const livre = parseFloat(newQuantite[index].livre) || 0;
      const reste = prevue - livre;
      
      // Supprimer toutes les lignes suivantes
      newQuantite.splice(index + 1);
      
      // Si reste > 0, ajouter une ligne supplémentaire
      if (reste > 0) {
        newQuantite.push({
          prevue: reste.toString(),
          livre: '',
          date_pod: '',
          pod: ''
        });
      }
    }
    
    // Si le champ livré est modifié
    if (champ === 'livre') {
      const prevue = parseFloat(newQuantite[index].prevue) || 0;
      const livre = parseFloat(valeur) || 0;
      const reste = prevue - livre;
      
      // Supprimer toutes les lignes suivantes
      newQuantite.splice(index + 1);
      
      // Si reste > 0, ajouter une ligne supplémentaire
      if (reste > 0) {
        newQuantite.push({
          prevue: reste.toString(),
          livre: '',
          date_pod: '',
          pod: ''
        });
      }
    }
    
    setLivraisonForm({...livraisonForm, quantite_livree: newQuantite});
  };

  // Fonction de calcul de progression pour la livraison
  const calculateLivraisonProgress = () => {
    try {
      let filledFields = 0;
      let totalFields = 0;
      
      // Champs de base obligatoires
      const baseFields = [
        'date_livraison',
        'lieu_livraison', 
        'site_livraison',
        'nom_receptionnaire',
        'fonction',
        'statut_livraison'
      ];
      
      baseFields.forEach(field => {
        totalFields++;
        if (livraisonForm[field as keyof typeof livraisonForm] && 
            (livraisonForm[field as keyof typeof livraisonForm] as string).trim()) {
          filledFields++;
        }
      });
      
      // État marchandise (au moins un doit être coché)
      totalFields++;
      const hasEtatMarchandise = Object.values(livraisonForm.etat_marchandise).some(value => value === true);
      if (hasEtatMarchandise) filledFields++;
      
      // Incident (doit être défini)
      totalFields++;
      if (livraisonForm.incident) filledFields++;
      
      // Si incident = oui, le détail doit être rempli
      if (livraisonForm.incident === 'oui') {
        totalFields++;
        if (livraisonForm.detail_incident.trim()) filledFields++;
      }
      
      // Vérification cruciale : toutes les quantités doivent être livrées (reste = 0)
      let allQuantitiesCompleted = true;
      let hasValidQuantities = false;
      
      livraisonForm.quantite_livree.forEach(quantite => {
        const prevue = parseFloat(quantite.prevue) || 0;
        const livre = parseFloat(quantite.livre) || 0;
        const reste = prevue - livre;
        
        if (prevue > 0) {
          hasValidQuantities = true;
          if (Math.abs(reste) > 0.01) { // Tolérance de 0.01 pour les erreurs d'arrondi
            allQuantitiesCompleted = false;
          }
        }
      });
      
      // Pondération : 70% pour les champs, 30% pour les quantités complètes
      const fieldsProgress = totalFields > 0 ? (filledFields / totalFields) * 70 : 0;
      const quantitiesProgress = (hasValidQuantities && allQuantitiesCompleted) ? 30 : 0;
      
      return Math.round(fieldsProgress + quantitiesProgress);
      
    } catch (error) {
      console.error('Erreur lors du calcul de la progression livraison:', error);
      return 0;
    }
  };

  const livraisonProgress = calculateLivraisonProgress();

  // Fonction de validation des champs obligatoires
  const validateLivraisonForm = () => {
    const errors = [];
    
    if (!livraisonForm.date_livraison) errors.push('Date de livraison est obligatoire');
    if (!livraisonForm.lieu_livraison.trim()) errors.push('Lieu de livraison est obligatoire');
    if (!livraisonForm.site_livraison.trim()) errors.push('Site de livraison est obligatoire');
    if (!livraisonForm.nom_receptionnaire.trim()) errors.push('Nom du réceptionnaire est obligatoire');
    if (!livraisonForm.fonction.trim()) errors.push('Fonction est obligatoire');
    if (!livraisonForm.statut_livraison) errors.push('Statut de livraison est obligatoire');
    if (!livraisonForm.incident) errors.push('Incident est obligatoire');
    
    // Vérifier qu'au moins une case d'état marchandise est cochée
    const hasEtatMarchandise = Object.values(livraisonForm.etat_marchandise).some(value => value === true);
    if (!hasEtatMarchandise) errors.push('Au moins un état marchandise doit être sélectionné');
    
    // Vérifier que la quantité livrée est remplie
    const hasQuantite = livraisonForm.quantite_livree.some(q => q.livre.trim());
    if (!hasQuantite) errors.push('La quantité livrée est obligatoire');
    
    return errors;
  };

  // État pour gérer si la livraison est déjà enregistrée
  const [isLivraisonSaved, setIsLivraisonSaved] = useState(false);

  // Fonction pour sauvegarder la livraison
  const saveLivraison = async () => {
    setIsSavingLivraison(true);
    try {
      // Préparer les données pour l'insertion
      const etatMarchandiseArray = Object.entries(livraisonForm.etat_marchandise)
        .filter(([key, value]) => value === true)
        .map(([key]) => key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()));
      
      const livraisonData = {
        id_dossier: dossierNumber, // À adapter selon votre structure
        date_livraison: livraisonForm.date_livraison,
        lieu_livraison: livraisonForm.lieu_livraison,
        site_livraison: livraisonForm.site_livraison,
        nom_receptionnaire: livraisonForm.nom_receptionnaire,
        fonction: livraisonForm.fonction,
        statut_livraison: livraisonForm.statut_livraison,
        quantite_livree: JSON.stringify(livraisonForm.quantite_livree),
        etat_marchandise: etatMarchandiseArray.join(', '),
        commentaire: livraisonForm.commentaire,
        incident: livraisonForm.incident,
        detail_incident: livraisonForm.detail_incident,
        documents: livraisonForm.documents?.name || null
      };

      // Insérer dans la table livraison via Supabase
      const { data, error } = await supabase
        .from('livraison')
        .insert([livraisonData])
        .select();

      if (error) {
        console.error('Erreur lors de la sauvegarde:', error);
        alert('Erreur lors de la sauvegarde: ' + error.message);
        return;
      }

      console.log('Livraison sauvegardée avec succès:', data);
      alert('Livraison sauvegardée avec succès!');
      setIsLivraisonSaved(true);
      setHasExistingLivraison(true);
      
    } catch (error) {
      console.error('Erreur inattendue:', error);
      alert('Erreur inattendue lors de la sauvegarde');
    } finally {
      setIsSavingLivraison(false);
    }
  };

  // Fonction pour mettre à jour la livraison
  const updateLivraison = async () => {
    try {
      // Préparer les données pour la mise à jour
      const etatMarchandiseArray = Object.entries(livraisonForm.etat_marchandise)
        .filter(([key, value]) => value === true)
        .map(([key]) => key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()));
      
      const livraisonData = {
        date_livraison: livraisonForm.date_livraison,
        lieu_livraison: livraisonForm.lieu_livraison,
        site_livraison: livraisonForm.site_livraison,
        nom_receptionnaire: livraisonForm.nom_receptionnaire,
        fonction: livraisonForm.fonction,
        statut_livraison: livraisonForm.statut_livraison,
        quantite_livree: JSON.stringify(livraisonForm.quantite_livree),
        etat_marchandise: etatMarchandiseArray.join(', '),
        commentaire: livraisonForm.commentaire,
        incident: livraisonForm.incident,
        detail_incident: livraisonForm.detail_incident,
        documents: livraisonForm.documents?.name || null,
        updated_at: new Date().toISOString()
      };

      // Mettre à jour dans la table livraison via Supabase
      const { data, error } = await supabase
        .from('livraison')
        .update(livraisonData)
        .eq('id_dossier', dossierNumber) // À adapter selon votre structure
        .select();

      if (error) {
        console.error('Erreur lors de la mise à jour:', error);
        alert('Erreur lors de la mise à jour: ' + error.message);
        return;
      }

      console.log('Livraison mise à jour avec succès:', data);
      alert('Livraison mise à jour avec succès!');
      
    } catch (error) {
      console.error('Erreur inattendue:', error);
      alert('Erreur inattendue lors de la mise à jour');
    }
  };

  // Initialiser tempCargoData avec les données existantes
  useEffect(() => {
    if (dossierData?.["details cargo"]) {
      setTempCargoData(dossierData["details cargo"]);
    }
  }, [dossierData]);

  // Initialiser le formulaire de facturation avec le numéro de dossier
  useEffect(() => {
    if (dossierNumber) {
      setFactureForm(prev => ({
        ...prev,
        numero_dossier: dossierNumber
      }));
    }
  }, [dossierNumber]);

  // Réinitialiser le formulaire de facture quand on change de dossier
  useEffect(() => {
    if (dossierNumber) {
      setFactureSaved(false);
      setSavingFacture(false);
    }
  }, [dossierNumber]);

  // Charger les documents shipping en fonction du mode de transport du dossier
  useEffect(() => {
    if (dossierData?.["Mode de transport:"] && isOpen) {
      loadShippingDocuments();
    }
  }, [dossierData?.["Mode de transport:"], isOpen]);

  const loadShippingDocuments = async () => {
    if (!dossierData?.["Mode de transport:"]) return;
    
    try {
      setLoadingDocuments(true);
      console.log('🔍 Début du chargement des documents shipping');
      console.log('📋 Mode de transport du dossier:', dossierData["Mode de transport:"]);
      
      const allDocuments = await ShippingDocumentsService.getAllShippingDocuments();
      console.log('📄 Tous les documents de la base:', allDocuments);
      console.log('📊 Nombre total de documents:', allDocuments.length);
      
      // Afficher les détails de chaque document pour debug
      allDocuments.forEach((doc, index) => {
        console.log(`📋 Document ${index + 1}:`, {
          id: doc.id,
          designation: doc.designation,
          mode_transport: doc.mode_transport
        });
      });
      
      // Normaliser les modes de transport pour la comparaison
      const dossierMode = dossierData["Mode de transport:"].toLowerCase().trim();
      console.log('🔍 Mode du dossier normalisé:', dossierMode);
      
      // Filtrer les documents par mode de transport avec correspondances flexibles
      const filteredDocuments = allDocuments.filter(doc => {
        const docMode = doc.mode_transport ? doc.mode_transport.toLowerCase().trim() : '';
        console.log(`🔍 Filtre document "${doc.designation}":`, {
          doc_mode_original: doc.mode_transport,
          doc_mode_normalized: docMode,
          dossier_mode_original: dossierData["Mode de transport:"],
          dossier_mode_normalized: dossierMode,
          matches: docMode === dossierMode || 
                  docMode === 'tous' || 
                  docMode === 'all' ||
                  !docMode ||
                  // Correspondances partielles communes
                  (dossierMode.includes('aerien') && docMode.includes('aerien')) ||
                  (dossierMode.includes('maritime') && docMode.includes('maritime')) ||
                  (dossierMode.includes('routier') && docMode.includes('routier')) ||
                  (dossierMode.includes('air') && docMode.includes('air')) ||
                  (dossierMode.includes('sea') && docMode.includes('sea')) ||
                  (dossierMode.includes('road') && docMode.includes('road')) ||
                  (dossierMode.includes('mer') && docMode.includes('mer')) ||
                  (dossierMode.includes('air') && docMode === 'aérien') ||
                  (dossierMode.includes('maritime') && docMode === 'maritime')
        });
        
        return docMode === dossierMode || 
               docMode === 'tous' || 
               docMode === 'all' ||
               !docMode ||
               // Correspondances partielles communes
               (dossierMode.includes('aerien') && docMode.includes('aerien')) ||
               (dossierMode.includes('maritime') && docMode.includes('maritime')) ||
               (dossierMode.includes('routier') && docMode.includes('routier')) ||
               (dossierMode.includes('air') && docMode.includes('air')) ||
               (dossierMode.includes('sea') && docMode.includes('sea')) ||
               (dossierMode.includes('road') && docMode.includes('road')) ||
               (dossierMode.includes('mer') && docMode.includes('mer')) ||
               (dossierMode.includes('air') && docMode === 'aérien') ||
               (dossierMode.includes('maritime') && docMode === 'maritime');
      });
      
      console.log('📋 Documents filtrés (final):', filteredDocuments);
      console.log('📊 Nombre de documents filtrés:', filteredDocuments.length);
      
      // Si aucun document ne correspond, afficher tous les documents avec un avertissement
      const finalDocuments = filteredDocuments.length > 0 ? filteredDocuments : allDocuments;
      
      if (filteredDocuments.length === 0 && allDocuments.length > 0) {
        console.log('⚠️ Aucun document ne correspond au mode de transport, affichage de tous les documents');
        console.log('🔍 Modes de transport disponibles dans les documents:');
        const uniqueModes = [...new Set(allDocuments.map(doc => doc.mode_transport).filter(Boolean))];
        uniqueModes.forEach(mode => console.log(`  - ${mode}`));
      }
      
      setShippingDocuments(finalDocuments);
    } catch (error) {
      console.error('❌ Erreur lors du chargement des documents shipping:', error);
      setShippingDocuments([]);
    } finally {
      setLoadingDocuments(false);
    }
  };

  // Fonction pour ajouter un document à la documentation du dossier
  const handleAddDocument = async (document: ShippingDocument) => {
    if (!dossierData?.ID) {
      alert('Erreur: Dossier non trouvé');
      return;
    }

    try {
      // Récupérer la structure existante de la documentation
      let currentDocumentation = [];
      let existingKeys = new Set<string>();
      
      if (dossierData.documentation) {
        try {
          currentDocumentation = JSON.parse(dossierData.documentation);
          if (!Array.isArray(currentDocumentation)) {
            currentDocumentation = [currentDocumentation];
          }
          
          // Extraire toutes les clés existantes
          currentDocumentation.forEach(item => {
            Object.keys(item).forEach(key => existingKeys.add(key));
          });
          
        } catch (e) {
          console.warn('Erreur parsing documentation existante:', e);
          currentDocumentation = [];
        }
      }

      // Créer le nouveau document en respectant la structure existante
      const newDocument: any = {};
      
      // Remplir uniquement avec les clés existantes
      existingKeys.forEach(key => {
        switch(key.toLowerCase()) {
          case 'designation':
          case 'document':
          case 'type':
          case 'libelle':
            newDocument[key] = document.designation;
            break;
          case 'mode_transport':
          case 'transport':
            newDocument[key] = document.mode_transport;
            break;
          case 'statut':
          case 'status':
            newDocument[key] = 'En attente';
            break;
          case 'date_ajout':
          case 'date':
          case 'created_at':
            newDocument[key] = new Date().toISOString().split('T')[0];
            break;
          case 'source':
            newDocument[key] = 'shipping_documents';
            break;
          default:
            // Pour les autres clés, laisser vide ou mettre une valeur par défaut
            newDocument[key] = '';
        }
      });

      // Si aucune structure existante, créer une structure de base
      if (existingKeys.size === 0) {
        newDocument.designation = document.designation;
        newDocument.mode_transport = document.mode_transport;
        newDocument.statut = 'En attente';
        newDocument.date_ajout = new Date().toISOString().split('T')[0];
      }

      // Ajouter le nouveau document à la liste existante
      const newDocumentation = [...currentDocumentation, newDocument];

      // Mettre à jour la base de données
      const { error } = await supabase
        .from('dossier')
        .update({ documentation: JSON.stringify(newDocumentation) })
        .eq('ID', dossierData.ID);

      if (error) {
        console.error('Erreur lors de l\'ajout du document:', error);
        alert('Erreur lors de l\'ajout du document');
        return;
      }

      // Mettre à jour l'état local
      setDossierData({
        ...dossierData,
        documentation: JSON.stringify(newDocumentation)
      });

      // Ajouter aux documents sélectionnés
      setSelectedDocuments([...selectedDocuments, document]);
      
      console.log('✅ Document ajouté avec succès à la documentation');
    } catch (error) {
      console.error('Erreur lors de l\'ajout du document:', error);
      alert('Erreur lors de l\'ajout du document');
    }
  };

  // Fonction pour gérer la soumission du formulaire d'ajout de document
  const handleAddNewDocumentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocumentForm.designation.trim()) {
      alert('La designation est obligatoire');
      return;
    }

    if (newDocumentForm.modes_transport.length === 0) {
      alert('Veuillez sélectionner au moins un mode de transport');
      return;
    }

    setSubmittingNewDocument(true);
    try {
      const rows = newDocumentForm.modes_transport.map((mode_transport) => ({
        designation: newDocumentForm.designation.trim(),
        mode_transport,
        created_by: newDocumentForm.created_by?.trim() || 'System',
      }));
      const { inserted, skipped } = await insertShippingDocuments(rows);

      if (inserted === 0 && skipped > 0) {
        alert('Ce document existe déjà pour le ou les modes sélectionnés.');
        return;
      }

      setNewDocumentForm({ designation: '', modes_transport: [], created_by: '' });
      setShowAddDocumentModal(false);
      await loadShippingDocuments();

      if (skipped > 0) {
        console.log(`✅ ${inserted} document(s) créé(s), ${skipped} ignoré(s) (doublon)`);
      } else {
        console.log('✅ Nouveaux documents créés avec succès dans la base de données');
      }
    } catch (error) {
      console.error('Erreur lors de l\'ajout du document:', error);
      const msg =
        error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: string }).message)
          : 'Erreur lors de l\'ajout du document';
      alert(msg);
    } finally {
      setSubmittingNewDocument(false);
    }
  };

  // Fonction pour ouvrir le modal d'ajout de document
  const handleAddNewDocument = () => {
    setNewDocumentForm({ designation: '', modes_transport: [], created_by: '' });
    setShowAddDocumentModal(true);
  };

  // Fonction de sauvegarde
  const handleSaveCargoData = async () => {
    if (!dossierData?.ID || !tempCargoData) return;
    
    try {
      setIsSaving(true);
      
      // Mettre à jour le dossier dans la base de données
      const updatedDossier = await DossierService.updateDossier(dossierData.ID, {
        "details cargo": tempCargoData
      });
      
      // Mettre à jour l'état local
      setDossierData({
        ...dossierData,
        "details cargo": tempCargoData
      });
      
      // Sortir du mode édition
      setIsEditMode(false);
      
      // Afficher une notification de succès
      alert('Détails cargo mis à jour avec succès!');
      
    } catch (error) {
      console.error('Erreur lors de la mise à jour:', error);
      alert('Erreur lors de la mise à jour des détails cargo');
    } finally {
      setIsSaving(false);
    }
  };

  // Calculer les TTC à partir des données de grille
  const ttcCalculations = React.useMemo(() => {
    if (!grilleData) return { achat: 0, vente: 0, marge: 0 };
    return calculateTTCFromDeboursAndPrestations(grilleData.debours, grilleData.prestations);
  }, [grilleData]);

  // Rafraîchir les données de clôture quand l'onglet "cloture" est activé
  useEffect(() => {
    if (activeTab === 'cloture' && dossierNumber) {
      console.log('🔄 Onglet Clôture activé, les données sont déjà chargées via fetchDossierData');
    }
  }, [activeTab, dossierNumber]);

  useEffect(() => {
    if (isOpen && dossierNumber) {
      // fetchDossierData charge maintenant aussi les données de clôture
      fetchDossierData();
      fetchExistingLivraison();
      fetchExistingFacture();
    }
  }, [isOpen, dossierNumber]);

  const fetchDossierData = async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('🔍 Recherche du dossier:', dossierNumber);
      
      // 1. Chercher d'abord dans table dossier par Numéro de dossier
      const { data: dossierData, error: dossierError } = await supabase
        .from('dossier')
        .select('*')
        .eq('"Numero dossier"', dossierNumber);

      console.log('📋 Résultat table dossier:', dossierData);
      
      if (dossierError) {
        console.error('Erreur table dossier:', dossierError);
      }

      let numeroGrille = null;
      let grilleDataResult = null;
      
      // 2. Si trouvé, récupérer le Numéro de grille et charger les données de grille
      if (dossierData && dossierData.length > 0) {
        const grilleNum = dossierData[0]['Numéro de grille'];
        setNumeroGrille(grilleNum);
        numeroGrille = grilleNum;
        console.log('🎯 Numéro de grille trouvé:', numeroGrille);
        
        // 3. Rechercher dans grille_facturation avec ce numéro (toujours)
        if (numeroGrille) {
          const { data: grilleData, error: grilleError } = await supabase
            .from('grille_facturation')
            .select('*')
            .eq('code', numeroGrille);

          console.log('📊 Résultat grille_facturation:', grilleData);

          if (!grilleError && grilleData && grilleData.length > 0) {
            console.log('✅ Données grille chargées avec succès');
            setDossierData(dossierData[0]);
            setGrilleData(grilleData[0]);
            grilleDataResult = grilleData[0];
          }
        }
      }
      
      // 4. Vérifier si le dossier existe dans la table cloture
      console.log('🗂️ Vérification table cloture...');
      const { data: clotureData, error: clotureError } = await supabase
        .from('cloture')
        .select('*')
        .eq('numero_dossier', dossierNumber)
        .single();
        
      if (!clotureError && clotureData) {
        console.log('✅ Données de cloture trouvées pour le dossier:', clotureData);
        
        // Mettre à jour l'état clotureData
        setClotureData(clotureData);
        
        // Charger les données de cloture directement dans les états d'édition
        if (clotureData.debours) {
          const clotureDebours = typeof clotureData.debours === 'string' 
            ? JSON.parse(clotureData.debours) 
            : clotureData.debours;
          setEditableDebours(clotureDebours);
          console.log('📊 Débours chargés depuis cloture:', clotureDebours.length, 'lignes');
        }
        
        if (clotureData.prestation) {
          const cloturePrestations = typeof clotureData.prestation === 'string' 
            ? JSON.parse(clotureData.prestation) 
            : clotureData.prestation;
          setEditablePrestations(cloturePrestations);
          console.log('📊 Prestations chargées depuis cloture:', cloturePrestations.length, 'lignes');
        }
        
        // Mettre à jour la progression selon les données de cloture
        if (clotureData.date_cloture && clotureData.statut_cloture) {
          setClotureProgress(100); // Clôture complétée
        } else if (clotureData.debours && clotureData.prestation) {
          setClotureProgress(25); // Données sauvegardées
        }
        
      } else {
        console.log('📋 Pas de données dans cloture - Utilisation des données de grille_facturation');
        
        // Si pas de données dans cloture, utiliser les données de grille_facturation pour les tableaux
        if (grilleDataResult) {
          const parsedDebours = typeof grilleDataResult.debours === 'string' 
            ? JSON.parse(grilleDataResult.debours) 
            : grilleDataResult.debours;
          const parsedPrestations = typeof grilleDataResult.prestations === 'string' 
            ? JSON.parse(grilleDataResult.prestations) 
            : grilleDataResult.prestations;
          
          setEditableDebours(parsedDebours || []);
          setEditablePrestations(parsedPrestations || []);
          console.log('📊 Tableaux initialisés avec données de grille_facturation');
          
          // Réinitialiser clotureData
          setClotureData(null);
          setClotureProgress(0);
        }
      }
      
      // 5. Si rien trouvé, erreur
      if (!dossierData || dossierData.length === 0) {
        setError(`Aucune donnée trouvée pour le dossier: ${dossierNumber}`);
      }
      
    } catch (err) {
      console.error('💥 Erreur:', err);
      setError(`Erreur: ${err instanceof Error ? err.message : 'Inconnue'}`);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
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
      <div className="dossier-detail-shell">
        <div className="dossier-detail-header">
          <h2 style={{ 
            margin: 0, 
            fontSize: '18px', 
            fontWeight: 'normal',
            color: 'white',
            padding: '5px 10px',
            borderRadius: '4px'
          }}>
            Dossier {dossierNumber} - Grille {numeroGrille || dossierData?.["Numéro de grille"]}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={() => {
                fetchDossierData();
              }}
              disabled={loading}
              style={{
                background: 'rgba(255, 255, 255, 0.0)',
                color: 'white',
                border: 'none',
                borderRadius: '50%',
                width: '28px',
                height: '28px',
                cursor: loading ? 'not-allowed' : 'pointer',
                fontSize: '18px',
                fontWeight: '500',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              onMouseEnter={(e) => {
                if (!loading) {
                  const target = e.target as HTMLElement;
                  target.style.backgroundColor = 'white';
                  target.style.color = '#dc3545';
                }
              }}
              onMouseLeave={(e) => {
                if (!loading) {
                  const target = e.target as HTMLElement;
                  target.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
                  target.style.color = 'white';
                }
              }}
            >
              <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-sync-alt'}`}></i>
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.0)',
                color: 'white',
                border: 'none',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                cursor: 'pointer',
                fontSize: '18px',
                fontWeight: '500',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              onMouseEnter={(e) => {
                const target = e.target as HTMLElement;
                target.style.backgroundColor = 'white';
                target.style.color = '#dc3545';
              }}
              onMouseLeave={(e) => {
                const target = e.target as HTMLElement;
                target.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
                target.style.color = 'white';
              }}
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
        </div>
        {/*SECTION CONTENU*/}
        <div className="dossier-detail-body">
            {loading ? (
              <div className="skeleton-container">
                {/* Skeleton Header */}
                <div className="skeleton-header">
                  <Skeleton width="200px" height="24px" />
                  <Skeleton width="150px" height="20px" />
                </div>
                
                {/* Skeleton Tabs */}
                <div className="skeleton-tabs">
                  <Skeleton width="100px" height="36px" />
                  <Skeleton width="100px" height="36px" />
                  <Skeleton width="100px" height="36px" />
                  <Skeleton width="100px" height="36px" />
                  <Skeleton width="100px" height="36px" />
                </div>
                
                {/* Skeleton Content */}
                <div className="skeleton-content">
                  {/* Skeleton Sidebar */}
                  <div className="skeleton-sidebar">
                    <div className="skeleton-info-grid">
                      {Array.from({ length: 8 }).map((_, index) => (
                        <div key={index} className="skeleton-info-item">
                          <Skeleton width="80px" height="16px" />
                          <Skeleton width="120px" height="16px" />
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {/* Skeleton Main Content */}
                  <div className="skeleton-main">
                    <Skeleton height="200px" />
                    <Skeleton height="300px" />
                  </div>
                </div>
              </div>
            ) : error ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#dc3545' }}>
                <div>{error}</div>
                <div style={{ marginTop: '10px', fontSize: '12px', color: '#6c757d' }}>
                  Code recherché: <strong>{dossierNumber}</strong>
                </div>
              </div>
            ) : dossierData ? (
              <div className="modal-content-split">
                {/* BLOC GAUCHE - Informations de la grille */}
                <div className="left-block">
                  <h3 className="left-block-title">
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ 
                        color: '#dc3545', 
                        fontSize: '16px',
                        marginRight: '4px',
                        display: 'inline-block',
                        width: '16px',
                        height: '16px',
                        textAlign: 'center',
                        lineHeight: '16px'
                      }}>▦</span>
                      <span style={{ color: '#dc3545' }}>Informations du dossier</span>
                    </span>
                  </h3>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <tbody>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', width: '50%', borderBottom: '1px solid #e9ecef' }}>Numéro Dossier:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{dossierData?.["Numero dossier"]}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Date ouverture:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{dossierData?.["date ouverture"]}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Date début opérations:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{dossierData?.["Date début estimé des opérations"]}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Numéro grille:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{dossierData?.["Numéro de grille"]}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Date creation:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{formatDate(grilleData?.created_at)}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Client:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{grilleData?.client ? grilleData.client.toUpperCase() : 'Non disponible'}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Service vendu:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{grilleData?.service_vendu ? capitalizeFirst(grilleData.service_vendu) : 'Non disponible'}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Région:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{grilleData?.bureau ? capitalizeFirst(grilleData.bureau) : 'Non disponible'}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Gestionnaire dossier:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{grilleData?.gestionnaire_dossier || 'Non disponible'}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Mouvement:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{grilleData?.mouvement || 'Non disponible'}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Catégorie nature:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{grilleData?.categorie_nature || 'Non disponible'}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Description Nature:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{grilleData?.nature || 'Non disponible'}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>ETA:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{dossierData?.ETA}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>ATA:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{dossierData?.ATA}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Scope of work:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{dossierData?.["Scope of work"]}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>Mode de transport:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>
                          {dossierData?.["Mode de transport:"]}
                          {dossierData?.["Mode de transport:"]?.toLowerCase().includes('maritime') && dossierData?.["Type de transport maritime"] && 
                            ` (${dossierData["Type de transport maritime"]})`
                          }
                        </td>
                      </tr>

                      <tr>
                        <td style={{marginTop:'20px', padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>TTC VENTE:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{ttcCalculations.vente > 0 ? formatMontant(ttcCalculations.vente, grilleData?.devise) : 'Non disponible'}</td>
                      </tr>

                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>TTC ACHAT:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px', borderBottom: '1px solid #e9ecef' }}>{ttcCalculations.achat > 0 ? formatMontant(ttcCalculations.achat, grilleData?.devise) : 'Non disponible'}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', fontWeight: 'normal', color: '#495057', fontSize: '11px' }}>TTC MARGE:</td>
                        <td style={{ padding: '8px', color: '#212529', fontSize: '11px' }}>{ttcCalculations.marge !== 0 ? formatMontant(ttcCalculations.marge, grilleData?.devise) : 'Non disponible'}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* BLOC DROIT - Onglets */}
                <div className="right-block">
                  <div className="right-block-tabs-host">
                  <Tabs
                    tabs={[
                      { id: 'Overview', label: 'Overview' },
                      { id: 'details-cargo', label: 'Détails cargo' },
                      { 
                        id: 'checklist', 
                        label: (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>Checklist</span>
                            {documentProgress > 0 && (
                              <span style={{
                                backgroundColor: documentProgress === 100 ? '#28a745' : documentProgress >= 50 ? '#ffc107' : '#dc3545',
                                color: 'white',
                                fontSize: '11px',
                                fontWeight: 'normal',
                                padding: '2px 6px',
                                borderRadius: '10px',
                                minWidth: '20px',
                                textAlign: 'center'
                              }}>
                                {documentProgress}%
                              </span>
                            )}
                          </div>
                        )
                      },
                      {
                        id: 'suivi-douane',
                        label: (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>Douane</span>
                            <span
                              style={{
                                backgroundColor:
                                  suiviDouaneTabProgress >= 100
                                    ? '#28a745'
                                    : suiviDouaneTabProgress >= 50
                                      ? '#ffc107'
                                      : '#dc3545',
                                color: 'white',
                                fontSize: '11px',
                                fontWeight: 'normal',
                                padding: '2px 6px',
                                borderRadius: '10px',
                                minWidth: '20px',
                                textAlign: 'center',
                              }}
                            >
                              {suiviDouaneTabProgress}%
                            </span>
                          </div>
                        ),
                      },
                      { id: 'debours', label: 'Débours' },
                      { 
                        id: 'livraison', 
                        label: (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>Livraison</span>
                            {livraisonProgress > 0 && (
                              <span style={{
                                backgroundColor: livraisonProgress === 100 ? '#28a745' : livraisonProgress >= 50 ? '#ffc107' : '#dc3545',
                                color: 'white',
                                fontSize: '10px',
                                fontWeight: 'normal',
                                padding: '2px 6px',
                                borderRadius: '10px',
                                minWidth: '20px',
                                textAlign: 'center'
                              }}>
                                {livraisonProgress}%
                              </span>
                            )}
                          </div>
                        )
                      },
                      { id: 'cloture', label: (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>Clôture</span>
                          {clotureProgress > 0 && (
                            <span style={{
                              backgroundColor: clotureProgress === 100 ? '#28a745' : '#007bff',
                              color: 'white',
                              fontSize: '11px',
                              fontWeight: 'normal',
                              padding: '2px 6px',
                              borderRadius: '10px',
                              minWidth: '20px',
                              textAlign: 'center'
                            }}>
                              {clotureProgress}%
                            </span>
                          )}
                        </div>
                      )},
                      { 
  id: 'facturation', 
  label: (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      <span>Facturation</span>
      {facturationProgress > 0 && (
        <span style={{
          backgroundColor: facturationProgress === 100 ? '#28a745' : facturationProgress >= 50 ? '#ffc107' : '#dc3545',
          color: 'white',
          fontSize: '10px',
          fontWeight: 'normal',
          padding: '2px 6px',
          borderRadius: '10px',
          minWidth: '16px',
          height: '16px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          lineHeight: '12px'
        }}>
          {facturationProgress}%
        </span>
      )}
    </div>
  )
}
                    ]}
                    activeTab={activeTab}
                    onTabChange={(tabId) => setActiveTab(tabId)}
                    style={{ marginBottom: '0' }}
                  />
                  
                  {/* Contenu de l'onglet actif */}
                  <div
                    className="tab-panel-scroll"
                    style={{
                    backgroundImage: 'url("/assets/images/monde.png")',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                    position: 'relative'
                  }}>
                    {/* Overlay pour la lisibilité */}
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      zIndex: 1
                    }}></div>
                    
                    {/* Contenu par-dessus l'overlay */}
                    <div style={{ position: 'relative', zIndex: 2 }}>
                      {/* Contenu selon l'onglet actif */}
                      {activeTab === 'Overview' && (
                        <div>
                          <h3 style={{ 
                            marginBottom: '30px', 
                            color: clotureData?.date_cloture ? '#dc3545' : '#495057', 
                            fontSize: '18px',
                            fontWeight: '600'
                          }}>
                            Cycle de vie du dossier
                            
                          </h3>
                          
                          {/* Timeline horizontale */}
                          <div style={{ 
                            position: 'relative', 
                            padding: '30px 20px'
                          }}>
                            {/* Étapes */}
                            <div style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              position: 'relative'
                            }}>
                              
                              {/* Étape 1: Ouverture du dossier */}
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                                <div style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '50%',
                                  backgroundColor: hasOuvertureInfo ? '#dc3545' : '#6c757d',
                                  border: '3px solid #ffffff',
                                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                                  marginBottom: '10px',
                                  position: 'relative',
                                  zIndex: 3
                                }}></div>
                                <div style={{ 
                                  fontWeight: 'normal', 
                                  fontSize: '12px',
                                  color: hasOuvertureInfo ? '#dc3545' : '#6c757d',
                                  marginBottom: '4px',
                                  minWidth: '90px'
                                }}>
                                  Ouverture
                                </div>
                                <div style={{ 
                                  fontSize: '10px',
                                  color: '#495057',
                                  marginBottom: '3px'
                                }}>
                                  {dossierData?.["date ouverture"] ? formatDate(dossierData["date ouverture"]) : 'En attente'}
                                </div>
                                {dossierData?.["Numero dossier"] && (
                                  <div style={{ 
                                    fontSize: '9px',
                                    color: '#6c757d'
                                  }}>
                                    N°: {dossierData["Numero dossier"]}
                                  </div>
                                )}
                              </div>
                              
                              {/* Ligne 1-2 */}
                              <div style={{
                                position: 'absolute',
                                top: '10px',
                                left: 'calc(10% + 13px)',
                                width: 'calc(20% - 26px)',
                                height: '2px',
                                backgroundColor: (hasOuvertureInfo && hasOperationsInfo) ? '#dc3545' : '#e9ecef',
                                zIndex: 1
                              }}></div>
                              
                              {/* Étape 2: Opérations */}
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                                <div style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '50%',
                                  backgroundColor: hasOperationsInfo ? '#dc3545' : '#6c757d',
                                  border: '3px solid #ffffff',
                                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                                  marginBottom: '10px',
                                  position: 'relative',
                                  zIndex: 3
                                }}></div>
                                <div style={{ 
                                  fontWeight: 'normal', 
                                  fontSize: '12px',
                                  color: hasOperationsInfo ? '#dc3545' : '#6c757d',
                                  marginBottom: '4px',
                                  minWidth: '90px'
                                }}>
                                  Opérations
                                </div>
                                <div style={{ 
                                  fontSize: '10px',
                                  color: '#495057',
                                  marginBottom: '3px'
                                }}>
                                  {dossierData?.["Date début estimé des opérations"] ? formatDate(dossierData["Date début estimé des opérations"]) : 'En attente'}
                                </div>
                                {dossierData?.["Scope of work"] && (
                                  <div style={{ 
                                    fontSize: '9px',
                                    color: '#6c757d'
                                  }}>
                                    {dossierData["Scope of work"].length > 12 ? 
                                      dossierData["Scope of work"].substring(0, 12) + '...' : 
                                      dossierData["Scope of work"]
                                    }
                                  </div>
                                )}
                              </div>
                              
                              {/* Ligne 2-3 */}
                              <div style={{
                                position: 'absolute',
                                top: '10px',
                                left: 'calc(30% + 13px)',
                                width: 'calc(20% - 26px)',
                                height: '2px',
                                backgroundColor: (hasOperationsInfo && hasLivraisonInfo) ? '#dc3545' : '#e9ecef',
                                zIndex: 1
                              }}></div>
                              
                              {/* Étape 3: Livraison */}
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                                <div style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '50%',
                                  backgroundColor: hasLivraisonInfo ? '#dc3545' : '#6c757d',
                                  border: '3px solid #ffffff',
                                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                                  marginBottom: '10px',
                                  position: 'relative',
                                  zIndex: 3
                                }}></div>
                                <div style={{ 
                                  fontWeight: 'normal', 
                                  fontSize: '12px',
                                  color: hasLivraisonInfo ? '#dc3545' : '#6c757d',
                                  marginBottom: '4px',
                                  minWidth: '90px'
                                }}>
                                  Livraison
                                </div>
                                <div style={{ 
                                  fontSize: '10px',
                                  color: '#6c757d',
                                  marginBottom: '3px'
                                }}>
                                  {hasLivraisonInfo ? 'Complétée' : 'En attente'}
                                </div>
                                
                                {/* Informations clés si livraison existe */}
                                {hasLivraisonInfo && livraisonForm.date_livraison && (
                                  <div style={{
                                    fontSize: '9px',
                                    color: '#6c757d',
                                    textAlign: 'center',
                                    marginTop: '5px',
                                    maxWidth: '120px',
                                    lineHeight: '1.2'
                                  }}>
                                    {new Date(livraisonForm.date_livraison).toLocaleDateString('fr-FR', {
                                      day: '2-digit',
                                      month: '2-digit',
                                      year: 'numeric'
                                    })}
                                  </div>
                                )}
                              </div>
                              
                              {/* Ligne 3-4 */}
                              <div style={{
                                position: 'absolute',
                                top: '10px',
                                left: 'calc(50% + 13px)',
                                width: 'calc(20% - 26px)',
                                height: '2px',
                                backgroundColor: (hasLivraisonInfo && hasClotureInfo) ? '#dc3545' : '#e9ecef',
                                zIndex: 1
                              }}></div>
                              
                              {/* Étape 4: Clôture */}
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                                <div style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '50%',
                                  backgroundColor: hasClotureInfo ? '#dc3545' : '#6c757d',
                                  border: '3px solid #ffffff',
                                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                                  marginBottom: '10px',
                                  position: 'relative',
                                  zIndex: 3
                                }}></div>
                                <div style={{ 
                                  fontWeight: 'normal', 
                                  fontSize: '12px',
                                  color: hasClotureInfo ? '#dc3545' : '#6c757d',
                                  marginBottom: '4px',
                                  minWidth: '90px'
                                }}>
                                  Clôture
                                </div>
                                <div style={{ 
                                  fontSize: '10px',
                                  color: hasClotureInfo ? '#dc3545' : '#6c757d'
                                }}>
                                  {hasClotureInfo ? 'Complétée' : 'En attente'}
                                </div>
                                
                                {/* Informations de clôture si elles existent */}
                                {hasClotureInfo && clotureData.date_cloture && (
                                  <div style={{
                                    fontSize: '9px',
                                    color: '#6c757d',
                                    textAlign: 'center',
                                    marginTop: '5px',
                                    maxWidth: '120px',
                                    lineHeight: '1.2'
                                  }}>
                                    <div style={{ marginBottom: '2px' }}>
                                      {new Date(clotureData.date_cloture).toLocaleDateString('fr-FR', {
                                        day: '2-digit',
                                        month: '2-digit',
                                        year: 'numeric'
                                      })}
                                    </div>
                                    {clotureData.montant_vente && (
                                      <div style={{ fontWeight: '500', color: '#dc3545' }}>
                                        {formatNumber(clotureData.montant_vente)} USD
                                      </div>
                                    )}
                                  </div>
                                )}
                                {grilleData && (
                                  <div style={{ 
                                    fontSize: '9px',
                                    color: '#6c757d',
                                    marginTop: '3px'
                                  }}>
                                    Grille: {grilleData.code || 'N/A'}
                                  </div>
                                )}
                              </div>
                              
                              {/* Ligne 4-5 */}
                              <div style={{
                                position: 'absolute',
                                top: '10px',
                                left: 'calc(70% + 13px)',
                                width: 'calc(20% - 26px)',
                                height: '2px',
                                backgroundColor: (hasClotureInfo && hasFacturationInfo) ? '#dc3545' : '#e9ecef',
                                zIndex: 1
                              }}></div>
                              
                              {/* Étape 5: Facturation */}
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                                <div style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '50%',
                                  backgroundColor: hasFacturationInfo ? '#dc3545' : '#6c757d',
                                  border: '3px solid #ffffff',
                                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                                  marginBottom: '10px',
                                  position: 'relative',
                                  zIndex: 3
                                }}></div>
                                <div style={{ 
                                  fontWeight: 'normal', 
                                  fontSize: '12px',
                                  color: hasFacturationInfo ? '#dc3545' : '#6c757d',
                                  marginBottom: '4px',
                                  minWidth: '90px'
                                }}>
                                  Facturation
                                </div>
                                <div style={{ 
                                  fontSize: '10px',
                                  color: hasFacturationInfo ? '#dc3545' : '#6c757d'
                                }}>
                                  {hasFacturationInfo ? 'Complétée' : 'En attente'}
                                </div>
                                
                                {/* Informations de facturation si elle existe */}
                                {hasFacturationInfo && (
                                  <div style={{
                                    fontSize: '9px',
                                    color: '#6c757d',
                                    textAlign: 'center',
                                    marginTop: '5px',
                                    maxWidth: '120px',
                                    lineHeight: '1.2'
                                  }}>
                                    {existingFacture.date_facturation && (
                                      <div style={{ marginBottom: '2px' }}>
                                        {new Date(existingFacture.date_facturation).toLocaleDateString('fr-FR', {
                                          day: '2-digit',
                                          month: '2-digit',
                                          year: 'numeric'
                                        })}
                                      </div>
                                    )}
                                    {existingFacture.montant_facture_usd && (
                                      <div style={{ fontWeight: '500', color: '#6c757d' }}>
                                        {formatNumber(existingFacture.montant_facture_usd)} USD
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}


                      {activeTab === 'checklist' && (
                        <div className="checklist-panel">
                          <h3 style={{ 
                            color: '#495057', 
                            fontSize: '18px',
                            fontWeight: 'normal',
                            marginBottom: '20px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '16px'
                          }}>
                            <span>Checklist Documents</span>
                            <div style={{ 
                              display: 'flex', 
                              alignItems: 'center', 
                              gap: '8px',
                              flex: 1,
                              maxWidth: '300px'
                            }}>
                              <div style={{
                                flex: 1,
                                height: '8px',
                                backgroundColor: '#e9ecef',
                                borderRadius: '4px',
                                overflow: 'hidden',
                                position: 'relative'
                              }}>
                                <div style={{
                                  width: `${documentProgress}%`,
                                  height: '100%',
                                  backgroundColor: documentProgress === 100 ? '#28a745' : documentProgress >= 50 ? '#ffc107' : '#dc3545',
                                  transition: 'width 0.3s ease',
                                  borderRadius: '4px'
                                }} />
                              </div>
                              <span style={{ 
                                fontSize: '14px', 
                                fontWeight: '500',
                                color: '#495057',
                                minWidth: '45px',
                                textAlign: 'right'
                              }}>
                                {documentProgress}%
                              </span>
                            </div>
                          </h3>
                          
                          <div className="checklist-columns">
                            {/* Bloc gauche - 30% : Liste des documents shipping */}
                            <div className="checklist-col checklist-col--left">
                              <h4 style={{ 
                                fontSize: '14px', 
                                fontWeight: 'normal', 
                                color: '#495057', 
                                marginBottom: '16px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px'
                              }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span>📄</span>
                                  Documents requis
                                </span>
                                <button
                                  onClick={loadShippingDocuments}
                                  disabled={loadingDocuments}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: loadingDocuments ? 'not-allowed' : 'pointer',
                                    padding: '4px',
                                    borderRadius: '4px',
                                    display: 'flex',
                                    alignItems: 'right',
                                    justifyContent: 'right',
                                    transition: 'all 0.2s ease',
                                    opacity: loadingDocuments ? 0.6 : 1
                                  }}
                                  onMouseEnter={(e) => {
                                    if (!loadingDocuments) {
                                      (e.target as HTMLElement).style.backgroundColor = '#f8f9fa';
                                    }
                                  }}
                                  onMouseLeave={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = 'transparent';
                                  }}
                                  title="Recharger les documents"
                                >
                                  <i 
                                    className={`fas ${loadingDocuments ? 'fa-spinner fa-spin' : 'fa-sync-alt'}`}
                                    style={{
                                      fontSize: '12px',
                                      color: '#6c757d'
                                    }}
                                  ></i>
                                </button>
                                <button
                                  onClick={handleAddNewDocument}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: '4px',
                                    borderRadius: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    transition: 'all 0.2s ease',
                                    marginLeft: '-122px' // Rapprocher les icônes
                                  }}
                                  onMouseEnter={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = '#e8f5e8';
                                  }}
                                  onMouseLeave={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = 'transparent';
                                  }}
                                  title="Ajouter un nouveau document"
                                >
                                  <Plus 
                                    size={12}
                                    style={{
                                      color: '#28a745'
                                    }}
                                  />
                                </button>
                              </h4>
                              
                              {loadingDocuments ? (
                                <div style={{ textAlign: 'center', padding: '20px' }}>
                                  <div style={{ 
                                    width: '20px', 
                                    height: '20px', 
                                    border: '2px solid #dee2e6', 
                                    borderTop: '2px solid #007bff', 
                                    borderRadius: '50%', 
                                    animation: 'spin 1s linear infinite',
                                    margin: '0 auto 10px'
                                  }}></div>
                                  <div style={{ fontSize: '12px', color: '#6c757d' }}>Chargement...</div>
                                </div>
                              ) : (() => {
                                // Récupérer les documents déjà transférés
                                let transferredDocuments = new Set<string>();
                                if (dossierData?.documentation) {
                                  try {
                                    const documentationData = JSON.parse(dossierData.documentation);
                                    const items = Array.isArray(documentationData) ? documentationData : [documentationData];
                                    transferredDocuments = new Set(
                                      items.map(item => item.designation || item.document || item.type).filter(Boolean)
                                    );
                                  } catch (e) {
                                    console.warn('Erreur parsing documentation pour filtrage:', e);
                                  }
                                }

                                // Filtrer les documents shipping pour exclure ceux déjà transférés
                                const availableDocuments = shippingDocuments.filter(doc => 
                                  !transferredDocuments.has(doc.designation)
                                );

                                return availableDocuments.length === 0 ? (
                                  <div style={{ textAlign: 'center', padding: '20px' }}>
                                    <div style={{ fontSize: '24px', marginBottom: '10px', opacity: '0.5' }}>📋</div>
                                    <div style={{ fontSize: '12px', color: '#6c757d' }}>
                                      {transferredDocuments.size > 0 
                                        ? 'Tous les documents requis ont déjà été ajoutés'
                                        : 'Aucun document requis pour ce mode de transport'
                                      }
                                    </div>
                                  </div>
                                ) : (
                                  <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                    <table style={{ 
                                      width: '100%', 
                                      borderCollapse: 'collapse',
                                      fontSize: '12px'
                                    }}>
                                      <thead>
                                        <tr>
                                          <th style={{ 
                                            padding: '8px 4px', 
                                            textAlign: 'left',
                                            fontWeight: 'normal',
                                            color: '#495057',
                                            borderBottom: '2px solid #dee2e6',
                                            fontSize: '11px',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.5px',
                                            width: '70%'
                                          }}>
                                            Document
                                          </th>
                                          <th style={{ 
                                            padding: '8px 4px', 
                                            textAlign: 'center',
                                            fontWeight: 'normal',
                                            color: '#495057',
                                            borderBottom: '2px solid #dee2e6',
                                            fontSize: '11px',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.5px',
                                            width: '30%'
                                          }}>
                                            Actions
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {availableDocuments.map((doc, index) => (
                                          <tr key={doc.id || index} style={{
                                            backgroundColor: index % 2 === 0 ? '#ffffff' : '#f8f9fa',
                                            transition: 'background-color 0.2s ease'
                                          }}
                                          onMouseEnter={(e) => {
                                            e.currentTarget.style.backgroundColor = '#e3f2fd';
                                          }}
                                          onMouseLeave={(e) => {
                                            e.currentTarget.style.backgroundColor = index % 2 === 0 ? '#ffffff' : '#f8f9fa';
                                          }}>
                                            <td style={{ 
                                              padding: '8px 4px',
                                              borderBottom: '1px solid #dee2e6',
                                              verticalAlign: 'middle',
                                              fontSize: '11px',
                                              color: '#212529',
                                              width: '70%'
                                            }}>
                                              <div style={{ 
                                                display: 'flex', 
                                                alignItems: 'center', 
                                                gap: '6px'
                                              }}>
                                                <label 
                                                  htmlFor={`doc-${doc.id || index}`}
                                                  style={{ 
                                                    cursor: 'pointer',
                                                    margin: 0,
                                                    fontSize: '11px',
                                                    lineHeight: '1.3'
                                                  }}
                                                >
                                                  {doc.designation}
                                                </label>
                                              </div>
                                            </td>
                                            <td style={{ 
                                              padding: '8px 4px',
                                              borderBottom: '1px solid #dee2e6',
                                              verticalAlign: 'middle',
                                              textAlign: 'center',
                                              width: '30%'
                                            }}>
                                              <button
                                                onClick={() => {
                                                  // Fonction pour ajouter le document à la documentation
                                                  handleAddDocument(doc);
                                                }}
                                                style={{
                                                  background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                                                  border: 'none',
                                                  borderRadius: '4px',
                                                  padding: '6px 10px',
                                                  cursor: 'pointer',
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  gap: '4px',
                                                  fontSize: '11px',
                                                  fontWeight: '500',
                                                  color: 'white',
                                                  transition: 'all 0.2s ease',
                                                  boxShadow: '0 2px 4px rgba(40, 167, 69, 0.3)',
                                                  margin: '0 auto'
                                                }}
                                                title="Ajouter ce document à la documentation"
                                                onMouseEnter={(e) => {
                                                  e.currentTarget.style.transform = 'scale(1.05)';
                                                  e.currentTarget.style.boxShadow = '0 4px 8px rgba(40, 167, 69, 0.4)';
                                                }}
                                                onMouseLeave={(e) => {
                                                  e.currentTarget.style.transform = 'scale(1)';
                                                  e.currentTarget.style.boxShadow = '0 2px 4px rgba(40, 167, 69, 0.3)';
                                                }}
                                              >
                                                <span style={{ fontSize: '12px' }}>→</span>
                                                <span>Ajouter</span>
                                              </button>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                    
                                    <div style={{
                                      marginTop: '12px',
                                      padding: '8px',
                                      backgroundColor: '#f8f9fa',
                                      borderRadius: '4px',
                                      fontSize: '10px',
                                      color: '#6c757d',
                                      textAlign: 'center'
                                    }}>
                                      {availableDocuments.length} document{availableDocuments.length > 1 ? 's' : ''} disponible{availableDocuments.length > 1 ? 's' : ''}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                            
                            {/* Bloc droite - 70% : Contenu de la documentation */}
                            <div className="checklist-col checklist-col--right">
                              <h4 style={{ 
                                fontSize: '14px', 
                                fontWeight: 'normal', 
                                color: '#495057', 
                                marginBottom: '16px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px'
                              }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span>📋</span>
                                  Documentation du dossier
                                </span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  {selectedDocuments.length > 0 && (
                                    <span style={{
                                      backgroundColor: '#28a745',
                                      color: 'white',
                                      padding: '2px 8px',
                                      borderRadius: '12px',
                                      fontSize: '10px',
                                      fontWeight: '600'
                                    }}>
                                      +{selectedDocuments.length} ajouté{selectedDocuments.length > 1 ? 's' : ''}
                                    </span>
                                  )}
                                  <button
                                    onClick={() => {
                                      // Ouvrir le modal de mise à jour
                                      if (dossierData?.documentation) {
                                        try {
                                          const documentationData = JSON.parse(dossierData.documentation);
                                          const items = Array.isArray(documentationData) ? documentationData : [documentationData];
                                          if (items.length > 0) {
                                            setTableFormData(items);
                                            setShowUpdateModal(true);
                                          }
                                        } catch (e) {
                                          console.warn('Erreur lors de la préparation de la mise à jour:', e);
                                        }
                                      }
                                    }}
                                    style={{
                                      background: 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)',
                                      border: 'none',
                                      borderRadius: '4px',
                                      padding: '4px 8px',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontSize: '10px',
                                      fontWeight: '500',
                                      color: 'white',
                                      transition: 'all 0.2s ease',
                                      boxShadow: '0 2px 4px rgba(0, 123, 255, 0.3)'
                                    }}
                                    title="Mettre à jour les informations du document"
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.transform = 'scale(1.05)';
                                      e.currentTarget.style.boxShadow = '0 4px 8px rgba(0, 123, 255, 0.4)';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.transform = 'scale(1)';
                                      e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 123, 255, 0.3)';
                                    }}
                                  >
                                    <span style={{ fontSize: '10px' }}>✏️</span>
                                    <span>Mise à jour</span>
                                  </button>
                                </span>
                              </h4>
                              
                              {dossierData?.documentation ? (
                                (() => {
                                  try {
                                    const documentationData = JSON.parse(dossierData.documentation);
                                    console.log('📄 Documentation JSON:', documentationData);
                                    
                                    // Vérifier si c'est un tableau ou un objet
                                    const isArray = Array.isArray(documentationData);
                                    const items = isArray ? documentationData : [documentationData];
                                    
                                    // Extraire toutes les clés uniques pour les en-têtes
                                    const allKeys = new Set<string>();
                                    items.forEach(item => {
                                      Object.keys(item).forEach(key => allKeys.add(key));
                                    });
                                    const headers = Array.from(allKeys);
                                    
                                    return (
                                      <div style={{ 
                                        backgroundColor: '#ffffff',
                                        borderRadius: '8px',
                                        border: '1px solid #e9ecef',
                                        overflow: 'hidden',
                                        boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                                      }}>
                                        <table style={{ 
                                          width: '100%', 
                                          borderCollapse: 'collapse',
                                          fontSize: '12px'
                                        }}>
                                          <thead>
                                            <tr style={{ backgroundColor: '#f8f9fa' }}>
                                              {headers.filter(header => header.toLowerCase() !== 'id').map((header, index) => (
                                                <th key={header} style={{ 
                                                  padding: '10px 8px', 
                                                  textAlign: 'left',
                                                  fontWeight: 'normal',
                                                  color: '#495057',
                                                  borderBottom: '2px solid #dee2e6',
                                                  fontSize: '11px',
                                                  textTransform: 'uppercase',
                                                  letterSpacing: '0.5px'
                                                }}>
                                                  {header.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                                </th>
                                              ))}
                                              <th style={{ 
                                                padding: '10px 8px', 
                                                textAlign: 'center',
                                                fontWeight: 'normal',
                                                color: '#495057',
                                                borderBottom: '2px solid #dee2e6',
                                                fontSize: '11px',
                                                textTransform: 'uppercase',
                                                letterSpacing: '0.5px',
                                                minWidth: '80px',
                                                width: '80px'
                                              }}>
                                                Actions
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {items.map((item, itemIndex) => {
                                              // Vérifier si ce document a été ajouté récemment via le transfert
                                              const isRecentlyAdded = selectedDocuments.some(selectedDoc => 
                                                selectedDoc.id === item.id
                                              );
                                              
                                              return (
                                              <tr key={itemIndex} style={{
                                                backgroundColor: itemIndex % 2 === 0 ? '#ffffff' : '#f8f9fa',
                                                transition: 'background-color 0.2s ease',
                                                borderLeft: isRecentlyAdded ? '4px solid #28a745' : 'none',
                                                boxShadow: isRecentlyAdded ? '0 2px 8px rgba(40, 167, 69, 0.15)' : 'none'
                                              }}
                                              onMouseEnter={(e) => {
                                                e.currentTarget.style.backgroundColor = '#e3f2fd';
                                              }}
                                              onMouseLeave={(e) => {
                                                e.currentTarget.style.backgroundColor = itemIndex % 2 === 0 ? '#ffffff' : '#f8f9fa';
                                              }}>
                                                {headers.map((header) => {
                                                  // Masquer la colonne ID
                                                  if (header.toLowerCase() === 'id') {
                                                    return null;
                                                  }
                                                  
                                                  return (
                                                  <td key={`${itemIndex}-${header}`} style={{ 
                                                    padding: '10px 8px',
                                                    borderBottom: itemIndex < items.length - 1 ? '1px solid #dee2e6' : 'none',
                                                    verticalAlign: 'middle',
                                                    fontSize: '11px',
                                                    color: '#212529',
                                                    position: 'relative'
                                                  }}>
                                                    {isRecentlyAdded && header === headers[0] && (
                                                      <span style={{
                                                        position: 'absolute',
                                                        top: '2px',
                                                        right: '2px',
                                                        backgroundColor: '#28a745',
                                                        color: 'white',
                                                        fontSize: '8px',
                                                        fontWeight: 'normal',
                                                        padding: '1px 4px',
                                                        borderRadius: '8px',
                                                        textTransform: 'uppercase',
                                                        letterSpacing: '0.5px'
                                                      }}>
                                                        Nouveau
                                                      </span>
                                                    )}
                                                    {(() => {
                                                      const value = item[header];
                                                      
                                                      // Gestion intelligente des valeurs
                                                      if (value === null || value === undefined) {
                                                        return <span style={{ color: '#6c757d', fontStyle: 'italic' }}>N/A</span>;
                                                      }
                                                      if (value === '') {
                                                        return <span style={{ color: '#6c757d' }}>—</span>;
                                                      }
                                                      if (typeof value === 'boolean') {
                                                        return (
                                                          <span style={{
                                                            padding: '2px 6px',
                                                            borderRadius: '10px',
                                                            fontSize: '10px',
                                                            fontWeight: 'normal',
                                                            backgroundColor: value ? '#d4edda' : '#f8d7da',
                                                            color: value ? '#155724' : '#721c24'
                                                          }}>
                                                            {value ? 'OUI' : 'NON'}
                                                          </span>
                                                        );
                                                      }
                                                      if (typeof value === 'number') {
                                                        return <span style={{ fontWeight: '500' }}>{value}</span>;
                                                      }
                                                      if (typeof value === 'object') {
                                                        return (
                                                          <pre style={{
                                                            margin: '0',
                                                            fontFamily: 'monospace',
                                                            fontSize: '9px',
                                                            color: '#495057',
                                                            backgroundColor: '#f8f9fa',
                                                            padding: '4px',
                                                            borderRadius: '3px',
                                                            border: '1px solid #e9ecef',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word',
                                                            maxWidth: '200px'
                                                          }}>
                                                            {JSON.stringify(value, null, 1)}
                                                          </pre>
                                                        );
                                                      }
                                                      
                                                      // Valeurs string avec formatage spécial
                                                      if (header.toLowerCase().includes('designation') || header.toLowerCase().includes('document')) {
                                                        return (
                                                          <span style={{
                                                            fontWeight: isRecentlyAdded ? '600' : '500',
                                                            color: isRecentlyAdded ? '#28a745' : '#212529'
                                                          }}>
                                                            {value}
                                                          </span>
                                                        );
                                                      }
                                                      
                                                      if (header.toLowerCase().includes('type')) {
                                                        return (
                                                          <span style={{
                                                            padding: '2px 6px',
                                                            borderRadius: '10px',
                                                            fontSize: '10px',
                                                            fontWeight: 'normal',
                                                            backgroundColor: '#e7f3ff',
                                                            color: '#0066cc'
                                                          }}>
                                                            {value}
                                                          </span>
                                                        );
                                                      }
                                                      
                                                      if (header.toLowerCase().includes('statut')) {
                                                        const statutValue = String(value).toLowerCase();
                                                        let bgColor = '#f8f9fa';
                                                        let textColor = '#495057';
                                                        let label = value;
                                                        
                                                        if (statutValue.includes('complet') || statutValue.includes('terminé') || statutValue.includes('validé')) {
                                                          bgColor = '#d4edda';
                                                          textColor = '#155724';
                                                        } else if (statutValue.includes('en cours') || statutValue.includes('progress')) {
                                                          bgColor = '#fff3cd';
                                                          textColor = '#856404';
                                                        } else if (statutValue.includes('attente') || statutValue.includes('pending')) {
                                                          bgColor = '#cce5ff';
                                                          textColor = '#004085';
                                                        } else if (statutValue.includes('annulé') || statutValue.includes('erreur')) {
                                                          bgColor = '#f8d7da';
                                                          textColor = '#721c24';
                                                        }
                                                        
                                                        return (
                                                          <span style={{
                                                            padding: '2px 6px',
                                                            borderRadius: '10px',
                                                            fontSize: '10px',
                                                            fontWeight: 'normal',
                                                            backgroundColor: bgColor,
                                                            color: textColor
                                                          }}>
                                                            {label}
                                                          </span>
                                                        );
                                                      }
                                                      
                                                      if (header.toLowerCase().includes('date') && value) {
                                                        const dateValue = new Date(value);
                                                        if (!isNaN(dateValue.getTime())) {
                                                          return (
                                                            <span style={{
                                                              fontSize: '11px',
                                                              color: '#495057',
                                                              fontFamily: 'monospace'
                                                            }}>
                                                              {dateValue.toLocaleDateString('fr-FR', {
                                                                day: '2-digit',
                                                                month: '2-digit',
                                                                year: 'numeric'
                                                              })}
                                                            </span>
                                                          );
                                                        }
                                                      }
                                                      
                                                      // Valeur par défaut
                                                      return <span>{value}</span>;
                                                    })()}
                                                  </td>
                                                  );
                                                })}
                                                <td style={{ 
                                                  padding: '10px 8px',
                                                  borderBottom: itemIndex < items.length - 1 ? '1px solid #dee2e6' : 'none',
                                                  verticalAlign: 'middle',
                                                  fontSize: '11px',
                                                  textAlign: 'center'
                                                }}>
                                                  <button
                                                    onClick={async () => {
                                                      // Fonction pour retirer le document de la documentation
                                                      const newItems = items.filter((_, index) => index !== itemIndex);
                                                      const updatedDocumentation = JSON.stringify(newItems);
                                                        
                                                        // Mettre à jour l'état local
                                                        if (dossierData) {
                                                          setDossierData({
                                                            ...dossierData,
                                                            documentation: updatedDocumentation
                                                          });
                                                        }
                                                        
                                                        // Mettre à jour la base de données
                                                        const { error } = await supabase
                                                          .from('dossier')
                                                          .update({ documentation: updatedDocumentation })
                                                          .eq('ID', dossierData.ID);

                                                        if (error) {
                                                          console.error('Erreur lors de la mise à jour de la documentation:', error);
                                                          return;
                                                        }
                                                    }}
                                                    style={{
                                                      padding: '4px 8px',
                                                      backgroundColor: '#dc3545',
                                                      color: 'white',
                                                      border: 'none',
                                                      borderRadius: '4px',
                                                      fontSize: '10px',
                                                      fontWeight: 'normal',
                                                      cursor: 'pointer',
                                                      transition: 'background-color 0.2s ease',
                                                      display: 'flex',
                                                      alignItems: 'center',
                                                      justifyContent: 'center',
                                                      margin: '0 auto'
                                                    }}
                                                    title="Retirer ce document de la documentation"
                                                    onMouseEnter={(e) => {
                                                      e.currentTarget.style.backgroundColor = '#c82333';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                      e.currentTarget.style.backgroundColor = '#dc3545';
                                                    }}
                                                  >
                                                    <Trash2 size={12} />
                                                  </button>
                                                </td>
                                              </tr>
                                              );
                                            })}
                                          </tbody>
                                        </table>
                                        
                                        {/* Résumé des données */}
                                        <div style={{
                                          padding: '10px 16px',
                                          backgroundColor: '#f8f9fa',
                                          borderTop: '1px solid #dee2e6',
                                          fontSize: '10px',
                                          color: '#6c757d',
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center'
                                        }}>
                                          <span>
                                            <strong>{items.length}</strong> élément{items.length > 1 ? 's' : ''} • <strong>{headers.length}</strong> propriétés
                                          </span>
                                          <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                                            {isArray ? 'Tableau' : 'Objet'}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  } catch (error) {
                                    console.error('❌ Erreur de parsing JSON documentation:', error);
                                    return (
                                      <div style={{ 
                                        textAlign: 'center', 
                                        padding: '30px',
                                        color: '#721c24',
                                        backgroundColor: '#f8d7da',
                                        borderRadius: '8px',
                                        border: '1px solid #f5c6cb'
                                      }}>
                                        <div style={{ fontSize: '36px', marginBottom: '15px', opacity: '0.5' }}>⚠️</div>
                                        <h4 style={{ 
                                          marginBottom: '8px',
                                          fontSize: '14px',
                                          fontWeight: '600'
                                        }}>
                                          Erreur de parsing JSON
                                        </h4>
                                        <p style={{ 
                                          fontSize: '11px',
                                          marginBottom: '15px',
                                          lineHeight: '1.4'
                                        }}>
                                          Impossible de parser les données de documentation.
                                        </p>
                                        <div style={{
                                          backgroundColor: '#ffffff',
                                          padding: '12px',
                                          borderRadius: '4px',
                                          border: '1px solid #f5c6cb',
                                          textAlign: 'left',
                                          fontSize: '9px',
                                          fontFamily: 'monospace',
                                          color: '#721c24',
                                          maxHeight: '150px',
                                          overflow: 'auto'
                                        }}>
                                          <strong>Données brutes :</strong><br/>
                                          {dossierData.documentation}
                                        </div>
                                      </div>
                                    );
                                  }
                                })()
                              ) : (
                                <div style={{ 
                                  textAlign: 'center', 
                                  padding: '50px 20px',
                                  color: '#6c757d',
                                  backgroundColor: '#f8f9fa',
                                  borderRadius: '8px',
                                  border: '1px solid #e9ecef'
                                }}>
                                  <div style={{ fontSize: '48px', marginBottom: '20px', opacity: '0.3' }}>
                                    📄
                                  </div>
                                  <h4 style={{ 
                                    marginBottom: '10px',
                                    fontSize: '16px',
                                    fontWeight: '600'
                                  }}>
                                    Aucune documentation disponible
                                  </h4>
                                  <p style={{ 
                                    fontSize: '12px',
                                    lineHeight: '1.5',
                                    maxWidth: '300px',
                                    margin: '0 auto'
                                  }}>
                                    Les informations de documentation ne sont pas disponibles pour ce dossier.
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {activeTab === 'details-cargo' && (
                        <div style={{ padding: '20px' }}>
                          <div style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            alignItems: 'center',
                            marginBottom: '15px'
                          }}>
                            <h3 style={{ 
                              color: '#495057', 
                              fontSize: '18px',
                              fontWeight: 'normal',
                              margin: '0'
                            }}>
                              Détails cargo
                            </h3>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              {isEditMode && (
                                <button
                                  onClick={() => {
                                    setIsEditMode(false);
                                    setTempCargoData('');
                                  }}
                                  disabled={isSaving}
                                  style={{
                                    padding: '8px 16px',
                                    backgroundColor: '#6c757d',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    cursor: isSaving ? 'not-allowed' : 'pointer',
                                    fontSize: '14px',
                                    fontWeight: '500',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    transition: 'all 0.2s ease',
                                    opacity: isSaving ? 0.7 : 1
                                  }}
                                  onMouseEnter={(e) => {
                                    if (!isSaving) {
                                      const target = e.target as HTMLElement;
                                      target.style.backgroundColor = '#5a6268';
                                      target.style.transform = 'translateY(-1px)';
                                    }
                                  }}
                                  onMouseLeave={(e) => {
                                    if (!isSaving) {
                                      const target = e.target as HTMLElement;
                                      target.style.backgroundColor = '#6c757d';
                                      target.style.transform = 'translateY(0)';
                                    }
                                  }}
                                >
                                  <i className="fas fa-times"></i>
                                  Annuler
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  if (isEditMode) {
                                    handleSaveCargoData();
                                  } else {
                                    // Initialiser tempCargoData avec les données actuelles en entrant en mode édition
                                    if (dossierData?.["details cargo"] && !tempCargoData) {
                                      setTempCargoData(dossierData["details cargo"]);
                                    }
                                    setIsEditMode(true);
                                  }
                                }}
                                disabled={isSaving}
                                style={{
                                  padding: '8px 16px',
                                  backgroundColor: isSaving ? '#6c757d' : (isEditMode ? '#28a745' : '#007bff'),
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: isSaving ? 'not-allowed' : 'pointer',
                                  fontSize: '14px',
                                  fontWeight: '500',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  transition: 'all 0.2s ease',
                                  opacity: isSaving ? 0.7 : 1
                                }}
                                onMouseEnter={(e) => {
                                  if (!isSaving) {
                                    const target = e.target as HTMLElement;
                                    target.style.backgroundColor = isEditMode ? '#218838' : '#0056b3';
                                    target.style.transform = 'translateY(-1px)';
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  if (!isSaving) {
                                    const target = e.target as HTMLElement;
                                    target.style.backgroundColor = isSaving ? '#6c757d' : (isEditMode ? '#28a745' : '#007bff');
                                    target.style.transform = 'translateY(0)';
                                  }
                                }}
                              >
                                <i className={`fas ${isSaving ? 'fa-spinner fa-spin' : (isEditMode ? 'fa-save' : 'fa-edit')}`}></i>
                                {isSaving ? 'Sauvegarde...' : (isEditMode ? 'Sauvegarder' : 'Mettre à jour')}
                              </button>
                            </div>
                          </div>
                          
                          {dossierData?.["details cargo"] ? (
                            (() => {
                              try {
                                // Utiliser les données temporaires en mode édition, sinon les données originales
                                const dataSource = isEditMode && tempCargoData ? tempCargoData : dossierData["details cargo"];
                                console.log('🔍 Mode édition:', isEditMode);
                                console.log('🔍 TempCargoData:', tempCargoData);
                                console.log('🔍 DataSource utilisé:', dataSource);
                                
                                const cargoDetails = JSON.parse(dataSource);
                                console.log('Parsed cargo details:', cargoDetails);
                                
                                // Vérifier si c'est un tableau ou un objet
                                const isArray = Array.isArray(cargoDetails);
                                let items = isArray ? cargoDetails : [cargoDetails];
                                
                                // En mode édition, ajouter une ligne vide si nécessaire
                                if (isEditMode && items.length === 0) {
                                  items = [{}];
                                }
                                
                                // Extraire toutes les clés uniques pour les en-têtes (sauf id)
                                const allKeys = new Set<string>();
                                items.forEach(item => {
                                  Object.keys(item).forEach(key => {
                                    if (key.toLowerCase() !== 'id') {
                                      allKeys.add(key);
                                    }
                                  });
                                });
                                const headers = Array.from(allKeys);
                                
                                // Calculer les totaux pour toutes les colonnes
                                const totals = headers.reduce((acc, header) => {
                                  const values = items.map(item => item[header]).filter(v => v !== null && v !== undefined && v !== '');
                                  
                                  if (values.length === 0) {
                                    acc[header] = null;
                                    return acc;
                                  }
                                  
                                  // Vérifier si tous les valeurs sont numériques
                                  const numericValues = values.filter(v => !isNaN(Number(v)));
                                  
                                  if (numericValues.length === values.length) {
                                    // Tous sont numériques, calculer la somme
                                    acc[header] = numericValues.reduce((sum, val) => sum + Number(val), 0);
                                  } else if (values.length === 1) {
                                    // Une seule valeur non numérique
                                    acc[header] = values[0];
                                  } else {
                                    // Valeurs mixtes ou textes, compter les occurrences
                                    const counts = values.reduce((countAcc, val) => {
                                      countAcc[val] = (countAcc[val] || 0) + 1;
                                      return countAcc;
                                    }, {} as Record<string, number>);
                                    
                                    // Afficher le décompte
                                    acc[header] = Object.entries(counts)
                                      .map(([val, count]) => `${val} (${count})`)
                                      .join(', ');
                                  }
                                  return acc;
                                }, {} as Record<string, number | string | null>);
                                
                                return (
                                  <div style={{ 
                                    backgroundColor: '#ffffff',
                                    borderRadius: '8px',
                                    border: '1px solid #e9ecef',
                                    overflow: 'hidden',
                                    boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                                  }}>
                                    {/* Tableau intelligent avec plusieurs lignes */}
                                    <table style={{ 
                                      width: '100%', 
                                      borderCollapse: 'collapse',
                                      fontSize: '14px'
                                    }}>
                                      <thead>
                                        <tr style={{ backgroundColor: '#f8f9fa' }}>
                                          {headers.map((header, index) => (
                                            <th key={header} style={{ 
                                              padding: '8px 6px', 
                                              textAlign: 'center',
                                              fontWeight: 'normal',
                                              color: '#495057',
                                              borderBottom: '2px solid #dee2e6',
                                              fontSize: '12px',
                                              textTransform: 'uppercase',
                                              letterSpacing: '0.5px',
                                              width: `${100 / headers.length}%`
                                            }}>
                                              {header.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                            </th>
                                          ))}
                                          {isEditMode && (
                                            <th style={{ 
                                              padding: '8px 6px', 
                                              textAlign: 'center',
                                              fontWeight: 'normal',
                                              color: '#495057',
                                              borderBottom: '2px solid #dee2e6',
                                              fontSize: '12px',
                                              width: '60px'
                                            }}>
                                              Actions
                                            </th>
                                          )}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {items.map((item, itemIndex) => (
                                          <tr 
                                            key={itemIndex}
                                            style={{
                                              backgroundColor: itemIndex % 2 === 0 ? '#ffffff' : '#f8f9fa',
                                              transition: 'background-color 0.2s ease'
                                            }}
                                            onMouseEnter={(e) => {
                                              if (!isEditMode) {
                                                e.currentTarget.style.backgroundColor = '#e3f2fd';
                                              }
                                            }}
                                            onMouseLeave={(e) => {
                                              e.currentTarget.style.backgroundColor = itemIndex % 2 === 0 ? '#ffffff' : '#f8f9fa';
                                            }}
                                          >
                                            {headers.map((header) => (
                                              <td key={`${itemIndex}-${header}`} style={{ 
                                                padding: '8px 6px',
                                                textAlign: 'center',
                                                color: '#212529',
                                                fontSize: '13px',
                                                borderBottom: itemIndex < items.length - 1 ? '1px solid #dee2e6' : 'none',
                                                verticalAlign: 'middle'
                                              }}>
                                                {isEditMode ? (
                                                  (() => {
                                                    // Déterminer le type d'input en fonction du header
                                                    if (header.toLowerCase().includes('typeemballage') || header.toLowerCase().includes('type_emballage')) {
                                                      return (
                                                        <select
                                                          value={item[header] || ''}
                                                          onChange={(e) => {
                                                            const newItems = [...items];
                                                            newItems[itemIndex] = {
                                                              ...newItems[itemIndex],
                                                              [header]: e.target.value,
                                                              id: newItems[itemIndex].id || `temp-${itemIndex}`
                                                            };
                                                            
                                                            // Recalculer le CBM si les dimensions sont présentes
                                                            if (newItems[itemIndex].longueur && newItems[itemIndex].largeur && newItems[itemIndex].hauteur && newItems[itemIndex].nbrColis) {
                                                              const cbm = (Number(newItems[itemIndex].longueur) * Number(newItems[itemIndex].largeur) * Number(newItems[itemIndex].hauteur) * Number(newItems[itemIndex].nbrColis)) / 1000000;
                                                              newItems[itemIndex].cbm = Math.round(cbm * 10000) / 10000; // Arrondi à 4 décimales
                                                            }
                                                            
                                                            const updatedJson = JSON.stringify(newItems);
                                                            setTempCargoData(updatedJson);
                                                          }}
                                                          style={{
                                                            width: '100%',
                                                            padding: '4px 8px',
                                                            border: '1px solid #dee2e6',
                                                            borderRadius: '4px',
                                                            fontSize: '12px',
                                                            textAlign: 'center',
                                                            backgroundColor: 'white'
                                                          }}
                                                        >
                                                          <option value="">Sélectionner...</option>
                                                          <option value="carton">Carton</option>
                                                          <option value="palette">Palette</option>
                                                          <option value="sac">Sac</option>
                                                          <option value="caisse">Caisse</option>
                                                          <option value="tonneau">Tonneau</option>
                                                          <option value="fût">Fût</option>
                                                          <option value="bidon">Bidon</option>
                                                          <option value="autre">Autre</option>
                                                        </select>
                                                      );
                                                    }
                                                    
                                                    // Inputs numériques avec calcul CBM automatique
                                                    if (header.toLowerCase().includes('longueur') || header.toLowerCase().includes('largeur') || header.toLowerCase().includes('hauteur') || header.toLowerCase().includes('nbrcolis') || header.toLowerCase().includes('nbr_colis')) {
                                                      return (
                                                        <input
                                                          type="number"
                                                          value={item[header] || ''}
                                                          onChange={(e) => {
                                                            const newValue = Number(e.target.value) || 0;
                                                            const newItems = [...items];
                                                            newItems[itemIndex] = {
                                                              ...newItems[itemIndex],
                                                              [header]: newValue,
                                                              id: newItems[itemIndex].id || `temp-${itemIndex}`
                                                            };
                                                            
                                                            // Recalculer le CBM si toutes les dimensions sont présentes
                                                            const longueur = newItems[itemIndex].longueur || 0;
                                                            const largeur = newItems[itemIndex].largeur || 0;
                                                            const hauteur = newItems[itemIndex].hauteur || 0;
                                                            const nbrColis = newItems[itemIndex].nbrColis || newItems[itemIndex].nbr_colis || 0;
                                                            
                                                            if (longueur && largeur && hauteur && nbrColis) {
                                                              const cbm = (longueur * largeur * hauteur * nbrColis) / 1000000;
                                                              newItems[itemIndex].cbm = Math.round(cbm * 10000) / 10000;
                                                            }
                                                            
                                                            const updatedJson = JSON.stringify(newItems);
                                                            setTempCargoData(updatedJson);
                                                          }}
                                                          style={{
                                                            width: '100%',
                                                            padding: '4px 8px',
                                                            border: '1px solid #dee2e6',
                                                            borderRadius: '4px',
                                                            fontSize: '12px',
                                                            textAlign: 'center',
                                                            backgroundColor: 'white'
                                                          }}
                                                          placeholder={`Saisir ${header}`}
                                                          min="0"
                                                          step="0.1"
                                                        />
                                                      );
                                                    }
                                                    
                                                    // Champ CBM en lecture seule (calculé automatiquement)
                                                    if (header.toLowerCase().includes('cbm')) {
                                                      return (
                                                        <input
                                                          type="number"
                                                          value={item[header] || ''}
                                                          readOnly
                                                          style={{
                                                            width: '100%',
                                                            padding: '4px 8px',
                                                            border: '1px solid #dee2e6',
                                                            borderRadius: '4px',
                                                            fontSize: '12px',
                                                            textAlign: 'center',
                                                            backgroundColor: '#f8f9fa',
                                                            color: '#6c757d'
                                                          }}
                                                          placeholder="Calculé auto"
                                                        />
                                                      );
                                                    }
                                                    
                                                    // Input numérique standard
                                                    if (header.toLowerCase().includes('poids') || header.toLowerCase().includes('volume') || header.toLowerCase().includes('taille')) {
                                                      return (
                                                        <input
                                                          type="number"
                                                          value={item[header] || ''}
                                                          onChange={(e) => {
                                                            const newValue = Number(e.target.value) || 0;
                                                            const newItems = [...items];
                                                            newItems[itemIndex] = {
                                                              ...newItems[itemIndex],
                                                              [header]: newValue,
                                                              id: newItems[itemIndex].id || `temp-${itemIndex}`
                                                            };
                                                            
                                                            const updatedJson = JSON.stringify(newItems);
                                                            setTempCargoData(updatedJson);
                                                          }}
                                                          style={{
                                                            width: '100%',
                                                            padding: '4px 8px',
                                                            border: '1px solid #dee2e6',
                                                            borderRadius: '4px',
                                                            fontSize: '12px',
                                                            textAlign: 'center',
                                                            backgroundColor: 'white'
                                                          }}
                                                          placeholder={`Saisir ${header}`}
                                                          min="0"
                                                          step="0.1"
                                                        />
                                                      );
                                                    }
                                                    
                                                    // Input text standard
                                                    return (
                                                      <input
                                                        type="text"
                                                        value={item[header] || ''}
                                                        onChange={(e) => {
                                                          const newItems = [...items];
                                                          newItems[itemIndex] = {
                                                            ...newItems[itemIndex],
                                                            [header]: e.target.value,
                                                            id: newItems[itemIndex].id || `temp-${itemIndex}`
                                                          };
                                                          
                                                          const updatedJson = JSON.stringify(newItems);
                                                          setTempCargoData(updatedJson);
                                                        }}
                                                        style={{
                                                          width: '100%',
                                                          padding: '4px 8px',
                                                          border: '1px solid #dee2e6',
                                                          borderRadius: '4px',
                                                          fontSize: '12px',
                                                          textAlign: 'center',
                                                          backgroundColor: 'white'
                                                        }}
                                                        placeholder={`Saisir ${header}`}
                                                      />
                                                    );
                                                  })()
                                                ) : (
                                                  (() => {
                                                    const value = item[header];
                                                    
                                                    // Gestion intelligente des valeurs
                                                    if (value === null || value === undefined) {
                                                      return <span style={{ color: '#6c757d', fontStyle: 'italic' }}>N/A</span>;
                                                    }
                                                    if (value === '') {
                                                      return <span style={{ color: '#6c757d' }}>—</span>;
                                                    }
                                                    if (typeof value === 'number') {
                                                      // Ajout d'unités intelligentes
                                                      if (header.toLowerCase().includes('poids')) {
                                                        return <span style={{ fontWeight: '500' }}>{value} kg</span>;
                                                      }
                                                      if (header.toLowerCase().includes('volume')) {
                                                        return <span style={{ fontWeight: '500' }}>{value} m³</span>;
                                                      }
                                                      return <span style={{ fontWeight: '500' }}>{value}</span>;
                                                    }
                                                    if (typeof value === 'boolean') {
                                                      return (
                                                        <span style={{
                                                          padding: '2px 8px',
                                                          borderRadius: '12px',
                                                          fontSize: '11px',
                                                          fontWeight: 'normal',
                                                          backgroundColor: value ? '#d4edda' : '#f8d7da',
                                                          color: value ? '#155724' : '#721c24'
                                                        }}>
                                                          {value ? 'OUI' : 'NON'}
                                                        </span>
                                                      );
                                                    }
                                                    if (typeof value === 'object') {
                                                      return (
                                                        <pre style={{
                                                          margin: '0',
                                                          fontFamily: 'monospace',
                                                          fontSize: '10px',
                                                          color: '#495057',
                                                          backgroundColor: '#f8f9fa',
                                                          padding: '4px',
                                                          borderRadius: '3px',
                                                          border: '1px solid #e9ecef',
                                                          whiteSpace: 'pre-wrap',
                                                          wordBreak: 'break-word',
                                                          maxWidth: '120px'
                                                        }}>
                                                          {JSON.stringify(value, null, 1)}
                                                        </pre>
                                                      );
                                                    }
                                                    // Valeurs string
                                                    if (header.toLowerCase().includes('type')) {
                                                      return (
                                                        <span style={{
                                                          padding: '2px 8px',
                                                          borderRadius: '12px',
                                                          fontSize: '11px',
                                                          fontWeight: 'normal',
                                                          backgroundColor: '#e7f3ff',
                                                          color: '#0066cc'
                                                        }}>
                                                          {value}
                                                        </span>
                                                      );
                                                    }
                                                    return <span>{value}</span>;
                                                  })()
                                                )}
                                              </td>
                                            ))}
                                            {isEditMode && (
                                              <td style={{ 
                                                padding: '14px 8px',
                                                textAlign: 'center',
                                                verticalAlign: 'middle'
                                              }}>
                                                <button
                                                  onClick={() => {
                                                    const newItems = items.filter((_, index) => index !== itemIndex);
                                                    const updatedJson = JSON.stringify(newItems);
                                                    setTempCargoData(updatedJson);
                                                  }}
                                                  style={{
                                                    padding: '4px 8px',
                                                    backgroundColor: '#dc3545',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    cursor: 'pointer',
                                                    fontSize: '12px'
                                                  }}
                                                  title="Supprimer cette ligne"
                                                >
                                                  <i className="fas fa-trash"></i>
                                                </button>
                                              </td>
                                            )}
                                          </tr>
                                        ))}
                                        
                                        {/* Ligne des totaux */}
                                        {!isEditMode && (
                                          <tr style={{ backgroundColor: '#f1f3f4', fontWeight: '600' }}>
                                            <td style={{ 
                                              padding: '12px 8px',
                                              textAlign: 'center',
                                              borderBottom: '2px solid #dee2e6',
                                              color: '#495057',
                                              fontSize: '12px',
                                              fontStyle: 'italic'
                                            }} colSpan={headers.length}>
                                              Totaux
                                            </td>
                                          </tr>
                                        )}
                                        {!isEditMode && (
                                          <tr style={{ backgroundColor: '#f1f3f4', fontWeight: '600' }}>
                                            {headers.map((header) => (
                                              <td key={`total-${header}`} style={{ 
                                                padding: '12px 8px',
                                                textAlign: 'center',
                                                borderBottom: 'none',
                                                color: '#495057',
                                                fontSize: '13px',
                                                fontWeight: '600'
                                              }}>
                                                {totals[header] !== null ? (
                                                  (() => {
                                                    const value = totals[header]!;
                                                    
                                                    // Si c'est une chaîne avec décompte
                                                    if (typeof value === 'string' && value.includes('(')) {
                                                      return <span style={{ fontSize: '11px', color: '#495057' }}>{value}</span>;
                                                    }
                                                    
                                                    // Si c'est une chaîne simple
                                                    if (typeof value === 'string') {
                                                      return <span style={{ fontWeight: '500' }}>{value}</span>;
                                                    }
                                                    
                                                    // Si c'est un nombre
                                                    if (typeof value === 'number') {
                                                      if (header.toLowerCase().includes('poids')) {
                                                        return <span style={{ fontWeight: 'normal', color: '#dc3545' }}>{value} kg</span>;
                                                      }
                                                      if (header.toLowerCase().includes('volume')) {
                                                        return <span style={{ fontWeight: 'normal', color: '#007bff' }}>{value} m³</span>;
                                                      }
                                                      if (header.toLowerCase().includes('cbm')) {
                                                        return <span style={{ fontWeight: 'normal', color: '#28a745' }}>{value.toFixed(4)}</span>;
                                                      }
                                                      if (header.toLowerCase().includes('taille') || header.toLowerCase().includes('longueur') || header.toLowerCase().includes('largeur') || header.toLowerCase().includes('hauteur')) {
                                                        return <span style={{ fontWeight: 'normal', color: '#6f42c1' }}>{value}</span>;
                                                      }
                                                      if (header.toLowerCase().includes('nbrcolis') || header.toLowerCase().includes('nbr_colis')) {
                                                        return <span style={{ fontWeight: 'normal', color: '#fd7e14' }}>{value}</span>;
                                                      }
                                                      return <span style={{ fontWeight: '600' }}>{value}</span>;
                                                    }
                                                    
                                                    return <span>{value}</span>;
                                                  })()
                                                ) : (
                                                  <span style={{ color: '#6c757d', fontStyle: 'italic' }}>—</span>
                                                )}
                                              </td>
                                            ))}
                                          </tr>
                                        )}
                                      </tbody>
                                    </table>
                                    
                                    {/* Bouton ajouter une ligne en mode édition */}
                                    {isEditMode && (
                                      <div style={{
                                        padding: '16px',
                                        backgroundColor: '#f8f9fa',
                                        borderTop: '1px solid #dee2e6',
                                        textAlign: 'center'
                                      }}>
                                        <button
                                          onClick={() => {
                                            console.log('Ajout d\'une nouvelle ligne...');
                                            
                                            // Créer un nouvel élément avec les bonnes propriétés
                                            const newItem: any = {};
                                            headers.forEach(header => {
                                              if (header.toLowerCase().includes('typeemballage') || header.toLowerCase().includes('type_emballage')) {
                                                newItem[header] = 'carton'; // Valeur par défaut
                                              } else if (header.toLowerCase().includes('poids') || header.toLowerCase().includes('volume') || header.toLowerCase().includes('taille') || header.toLowerCase().includes('longueur') || header.toLowerCase().includes('largeur') || header.toLowerCase().includes('hauteur') || header.toLowerCase().includes('nbrcolis') || header.toLowerCase().includes('nbr_colis')) {
                                                newItem[header] = 0; // Valeur par défaut pour les nombres
                                              } else {
                                                newItem[header] = ''; // Valeur par défaut pour les textes
                                              }
                                            });
                                            newItem.id = `temp-${Date.now()}`;
                                            
                                            console.log('Nouvel élément:', newItem);
                                            
                                            // Ajouter le nouvel élément
                                            const newItems = [...items, newItem];
                                            const updatedJson = JSON.stringify(newItems);
                                            setTempCargoData(updatedJson);
                                            
                                            console.log('Nouveau JSON:', updatedJson);
                                          }}
                                          style={{
                                            padding: '8px 16px',
                                            backgroundColor: '#28a745',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                            fontSize: '14px',
                                            fontWeight: '500',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            margin: '0 auto'
                                          }}
                                        >
                                          <i className="fas fa-plus"></i>
                                          Ajouter une ligne
                                        </button>
                                      </div>
                                    )}
                                    
                                    {/* Résumé des données */}
                                    <div style={{
                                      padding: '12px 16px',
                                      backgroundColor: '#f8f9fa',
                                      borderTop: '1px solid #dee2e6',
                                      fontSize: '11px',
                                      color: '#6c757d',
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center'
                                    }}>
                                      <span>
                                        <strong>{items.length}</strong> élément{items.length > 1 ? 's' : ''} • <strong>{headers.length}</strong> propriétés
                                      </span>
                                      <span style={{ fontFamily: 'monospace', fontSize: '10px' }}>
                                        {isArray ? 'Tableau' : 'Objet'} {isEditMode && '• Mode édition'}
                                      </span>
                                    </div>
                                  </div>
                                );
                              } catch (error) {
                                console.error('JSON parsing error:', error);
                                return (
                                  <div style={{ 
                                    textAlign: 'center', 
                                    padding: '40px',
                                    color: '#721c24',
                                    backgroundColor: '#f8d7da',
                                    borderRadius: '8px',
                                    border: '1px solid #f5c6cb'
                                  }}>
                                    <div style={{ fontSize: '48px', marginBottom: '20px', opacity: '0.5' }}>⚠️</div>
                                    <h4 style={{ 
                                      marginBottom: '10px',
                                      fontSize: '18px',
                                      fontWeight: '600'
                                    }}>
                                      Erreur de parsing JSON
                                    </h4>
                                    <p style={{ 
                                      fontSize: '14px',
                                      marginBottom: '20px',
                                      lineHeight: '1.5'
                                    }}>
                                      Impossible de parser les données du cargo. Le format JSON est invalide.
                                    </p>
                                    <div style={{
                                      backgroundColor: '#ffffff',
                                      padding: '16px',
                                      borderRadius: '4px',
                                      border: '1px solid #f5c6cb',
                                      textAlign: 'left',
                                      fontSize: '12px',
                                      fontFamily: 'monospace',
                                      color: '#721c24',
                                      maxHeight: '200px',
                                      overflow: 'auto'
                                    }}>
                                      <strong>Données brutes :</strong><br/>
                                      {dossierData["details cargo"]}
                                    </div>
                                  </div>
                                );
                              }
                            })()
                          ) : (
                            <div style={{ 
                              textAlign: 'center', 
                              padding: '60px 20px',
                              color: '#6c757d',
                              backgroundColor: '#f8f9fa',
                              borderRadius: '8px',
                              border: '1px solid #e9ecef'
                            }}>
                              <div style={{ fontSize: '72px', marginBottom: '20px', opacity: '0.3' }}>
                                📦
                              </div>
                              <h4 style={{ 
                                marginBottom: '10px',
                                fontSize: '18px',
                                fontWeight: '600'
                              }}>
                                Aucun détail cargo disponible
                              </h4>
                              <p style={{ 
                                fontSize: '14px',
                                lineHeight: '1.5',
                                maxWidth: '400px',
                                margin: '0 auto'
                              }}>
                                Les informations détaillées du cargo ne sont pas disponibles pour ce dossier. 
                                Veuillez contacter le service logistique pour plus d'informations.
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {activeTab === 'suivi-douane' && dossierData?.ID && (
                        <div
                          className="suivi-douane-panel-host"
                          style={{
                            padding: '16px 20px',
                            height: 'min(calc(100vh - 320px), 680px)',
                            minHeight: 400,
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden',
                          }}
                        >
                          <SuiviDouanePanel
                            dossierId={dossierData.ID}
                            suiviDouaneRaw={dossierData.suivi_douane}
                            onSaved={async () => {
                              const { data } = await supabase
                                .from('dossier')
                                .select('*')
                                .eq('ID', dossierData.ID)
                                .maybeSingle();
                              if (data) setDossierData(data as DossierData);
                            }}
                          />
                        </div>
                      )}

                      {activeTab === 'debours' && (
                        <div style={{ padding: '20px', height: '100%', display: 'flex', flexDirection: 'column' }}>
                          {/* Sous-onglets */}
                          <div style={{ 
                            display: 'flex',
                            position: 'relative',
                            borderBottom: '2px solid #e9ecef',
                            overflowX: 'hidden',
                            marginBottom: '20px'
                          }}>
                            <button
                              onClick={() => setActiveDeboursSubTab('fiche_financiere')}
                              className={activeDeboursSubTab === 'fiche_financiere' ? 'tab active' : 'tab'}
                              style={{
                                flex: 'none',
                                minWidth: 'fit-content',
                                padding: '16px 24px',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: '14px',
                                fontWeight: '500',
                                color: activeDeboursSubTab === 'fiche_financiere' ? '#dc3545' : '#6c757d',
                                textAlign: 'left',
                                position: 'relative',
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                whiteSpace: 'nowrap',
                                outline: 'none',
                                marginRight: '8px'
                              }}
                              onMouseEnter={(e) => {
                                if (activeDeboursSubTab !== 'fiche_financiere') {
                                  e.currentTarget.style.color = '#495057';
                                  e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.02)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (activeDeboursSubTab !== 'fiche_financiere') {
                                  e.currentTarget.style.color = '#6c757d';
                                  e.currentTarget.style.backgroundColor = 'none';
                                }
                              }}
                            >
                              Fiche financière
                              {activeDeboursSubTab === 'fiche_financiere' && (
                                <style>{`
                                  .tab.active::after {
                                    content: '';
                                    position: absolute;
                                    bottom: -1px;
                                    left: 0;
                                    width: 100%;
                                    height: 2px;
                                    background-color: #dc3545;
                                    transform: scaleX(1);
                                    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                                    transform-origin: center;
                                  }
                                `}</style>
                              )}
                            </button>
                            <button
                              onClick={() => setActiveDeboursSubTab('debours')}
                              className={activeDeboursSubTab === 'debours' ? 'tab active' : 'tab'}
                              style={{
                                flex: 'none',
                                minWidth: 'fit-content',
                                padding: '16px 24px',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: '14px',
                                fontWeight: '500',
                                color: activeDeboursSubTab === 'debours' ? '#dc3545' : '#6c757d',
                                textAlign: 'left',
                                position: 'relative',
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                whiteSpace: 'nowrap',
                                outline: 'none',
                                marginRight: '8px'
                              }}
                              onMouseEnter={(e) => {
                                if (activeDeboursSubTab !== 'debours') {
                                  e.currentTarget.style.color = '#495057';
                                  e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.02)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (activeDeboursSubTab !== 'debours') {
                                  e.currentTarget.style.color = '#6c757d';
                                  e.currentTarget.style.backgroundColor = 'none';
                                }
                              }}
                            >
                              Débours
                              {activeDeboursSubTab === 'debours' && (
                                <style>{`
                                  .tab.active::after {
                                    content: '';
                                    position: absolute;
                                    bottom: -1px;
                                    left: 0;
                                    width: 100%;
                                    height: 2px;
                                    background-color: #dc3545;
                                    transform: scaleX(1);
                                    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                                    transform-origin: center;
                                  }
                                `}</style>
                              )}
                            </button>
                          </div>

                          {/* Contenu du sous-onglet actif */}
                          <div style={{ flex: 1, overflowY: 'auto' }}>
                            {activeDeboursSubTab === 'fiche_financiere' && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                {/* Contenu de la fiche financière - identique à l'onglet Clôture */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                  {/* Barre de progression et boutons d'action */}
                                  <div style={{
                                    background: 'white',
                                    borderRadius: '8px',
                                    padding: '16px 20px',
                                    border: '1px solid #e9ecef',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                  }}>
                                    {/* Boutons à gauche */}
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                      {!isEditingCloture ? (
                                        <button
                                          style={{
                                            padding: '8px 16px',
                                            border: '1px solid #007bff',
                                            borderRadius: '4px',
                                            backgroundColor: '#007bff',
                                            color: 'white',
                                            fontSize: '14px',
                                            fontWeight: '500',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease'
                                          }}
                                          onMouseEnter={(e) => {
                                            e.currentTarget.style.backgroundColor = '#0056b3'
                                          }}
                                          onMouseLeave={(e) => {
                                            e.currentTarget.style.backgroundColor = '#007bff'
                                          }}
                                          onClick={() => {
                                            setIsEditingCloture(true);
                                            setIsEditingTables(true);
                                            
                                            if (clotureData) {
                                              setClotureForm({
                                                date_cloture: clotureData.date_cloture || '',
                                                statut_cloture: clotureData.statut_cloture || '',
                                                notes_cloture: clotureData.notes_cloture || ''
                                              });
                                            } else {
                                              setClotureForm({
                                                date_cloture: '',
                                                statut_cloture: '',
                                                notes_cloture: ''
                                              });
                                            }
                                          }}
                                        >
                                          Éditer
                                        </button>
                                      ) : (
                                        <>
                                          <button
                                            onClick={saveToClotureTable}
                                            disabled={isSaving}
                                            style={{
                                              padding: '8px 16px',
                                              border: '1px solid #28a745',
                                              borderRadius: '4px',
                                              backgroundColor: isSaving ? '#6c757d' : '#28a745',
                                              color: 'white',
                                              fontSize: '14px',
                                              cursor: isSaving ? 'not-allowed' : 'pointer'
                                            }}
                                          >
                                            {isSaving ? 'Sauvegarde...' : 'Sauvegarder'}
                                          </button>
                                          <button
                                            onClick={() => {
                                              setIsEditingCloture(false);
                                              cancelEditingTables();
                                            }}
                                            style={{
                                              padding: '8px 16px',
                                              border: '1px solid #6c757d',
                                              borderRadius: '4px',
                                              backgroundColor: '#6c757d',
                                              color: 'white',
                                              fontSize: '14px',
                                              cursor: 'pointer'
                                            }}
                                          >
                                            Annuler
                                          </button>
                                        </>
                                      )}
                                    </div>

                                    {/* Barre de progression à droite */}
                                    <div style={{ 
                                      display: 'flex', 
                                      alignItems: 'center', 
                                      gap: '12px',
                                      minWidth: '200px'
                                    }}>
                                      <span style={{ 
                                        fontSize: '12px', 
                                        color: '#6c757d',
                                        fontWeight: '500'
                                      }}>
                                        Progression:
                                      </span>
                                      <div style={{
                                        flex: 1,
                                        height: '8px',
                                        backgroundColor: '#e9ecef',
                                        borderRadius: '4px',
                                        overflow: 'hidden',
                                        position: 'relative'
                                      }}>
                                        <div style={{
                                          height: '100%',
                                          width: `${clotureProgress}%`,
                                          backgroundColor: clotureProgress === 100 ? '#28a745' : '#007bff',
                                          transition: 'width 0.3s ease',
                                          borderRadius: '4px'
                                        }}/>
                                      </div>
                                      <span style={{ 
                                        fontSize: '12px', 
                                        color: '#495057',
                                        fontWeight: 'normal',
                                        minWidth: '35px',
                                        textAlign: 'right'
                                      }}>
                                        {clotureProgress}%
                                      </span>
                                    </div>
                                  </div>

                                  {/* Informations générales */}
                                  <div style={{
                                    background: 'white',
                                    borderRadius: '8px',
                                    padding: '20px',
                                    border: '1px solid #e9ecef',
                                    maxHeight: '200px',
                                    overflowY: 'auto'
                                  }}>
                                    <div style={{
                                      fontSize: '16px',
                                      fontWeight: 'normal',
                                      color: '#8b0000',
                                      borderBottom: '2px solid #8b0000',
                                      paddingBottom: '8px',
                                      marginBottom: '16px',
                                      position: 'sticky',
                                      top: '0',
                                      background: 'white',
                                      zIndex: '1'
                                    }}>
                                      Informations générales
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', fontSize: '12px' }}>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Numéro de grille</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.code || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Type source</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.type_source || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Référence cotation</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.reference_source || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>PO Number</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.PO_number || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Bureau</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.bureau || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Client</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.client || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Service vendu</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.service_vendu || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Catégorie nature</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.categorie_nature || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Devise</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.devise || 'Non disponible'}</div>
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Gestionnaire dossier</div>
                                        <div style={{ color: '#212529' }}>{grilleData?.gestionnaire_dossier || 'Non disponible'}</div>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Débours Opérationnel */}
                                  <div style={{
                                    background: 'white',
                                    borderRadius: '8px',
                                    padding: '20px',
                                    border: '1px solid #e9ecef',
                                    maxHeight: '250px',
                                    overflowY: 'auto'
                                  }}>
                                    <div style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      fontSize: '16px',
                                      fontWeight: 'normal',
                                      color: '#8b0000',
                                      borderBottom: '2px solid #8b0000',
                                      paddingBottom: '8px',
                                      marginBottom: '16px',
                                      position: 'sticky',
                                      top: '0',
                                      background: 'white',
                                      zIndex: '1'
                                    }}>
                                      <span>Débours Opérationnel</span>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        {selectedDebours.size > 0 && (
                                          <>
                                            <span style={{ 
                                              fontSize: '12px', 
                                              color: '#6c757d',
                                              fontWeight: 'normal'
                                            }}>
                                              {selectedDebours.size} sélectionné{selectedDebours.size > 1 ? 's' : ''}
                                            </span>
                                            <select
                                              value={selectedType}
                                              onChange={(e) => setSelectedType(e.target.value as any)}
                                              style={{
                                                padding: '4px 8px',
                                                fontSize: '11px',
                                                border: '1px solid #dee2e6',
                                                borderRadius: '4px',
                                                backgroundColor: 'white'
                                              }}
                                            >
                                              <option value="facture_fournisseur">Facture fournisseur</option>
                                              <option value="bulletin">Bulletin</option>
                                              <option value="bon_caisse">Bon de caisse</option>
                                            </select>
                                            <button
                                              onClick={validateSelection}
                                              style={{
                                                padding: '4px 12px',
                                                fontSize: '11px',
                                                backgroundColor: '#007bff',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s'
                                              }}
                                              onMouseEnter={(e) => {
                                                e.currentTarget.style.backgroundColor = '#0056b3';
                                              }}
                                              onMouseLeave={(e) => {
                                                e.currentTarget.style.backgroundColor = '#007bff';
                                              }}
                                            >
                                              Valider
                                            </button>
                                          </>
                                        )}
                                        {isEditingTables && (
                                          <button
                                            onClick={addDeboursRow}
                                            style={{
                                              padding: '6px 12px',
                                              fontSize: '11px',
                                              backgroundColor: '#28a745',
                                              color: 'white',
                                              border: 'none',
                                              borderRadius: '4px',
                                              cursor: 'pointer',
                                              transition: 'all 0.2s'
                                            }}
                                            onMouseEnter={(e) => {
                                              e.currentTarget.style.backgroundColor = '#218838';
                                            }}
                                            onMouseLeave={(e) => {
                                              e.currentTarget.style.backgroundColor = '#28a745';
                                            }}
                                            title="Ajouter une ligne de débours"
                                          >
                                            <i className="fas fa-plus" style={{ marginRight: '4px' }}></i>
                                            Ajouter une ligne
                                          </button>
                                        )}
                                        
                                        <button
                                          onClick={() => setIsDeboursCollapsed(!isDeboursCollapsed)}
                                          style={{
                                            background: 'none',
                                            border: 'none',
                                            cursor: 'pointer',
                                            padding: '4px',
                                            borderRadius: '4px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            transition: 'all 0.2s'
                                          }}
                                          onMouseEnter={(e) => {
                                            e.currentTarget.style.backgroundColor = '#f0f0f0';
                                          }}
                                          onMouseLeave={(e) => {
                                            e.currentTarget.style.backgroundColor = 'none';
                                          }}
                                          title={isDeboursCollapsed ? "Déplier" : "Replier"}
                                        >
                                          <i 
                                            className={`fas fa-chevron-${isDeboursCollapsed ? 'down' : 'up'}`}
                                            style={{
                                              fontSize: '14px',
                                              color: '#0066cc',
                                              transition: 'transform 0.2s'
                                            }}
                                          ></i>
                                        </button>
                                      </div>
                                    </div>
                                    
                                    <div style={{
                                      display: isDeboursCollapsed ? 'none' : 'block',
                                      overflowX: 'auto'
                                    }}>
                                      <table style={{
                                        width: '100%',
                                        borderCollapse: 'collapse',
                                        fontSize: '11px'
                                      }}>
                                        <thead>
                                          <tr style={{ background: '#f8f9fa', position: 'sticky', top: '0', zIndex: '3' }}>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                              <input
                                                type="checkbox"
                                                style={{ transform: 'scale(1.2)' }}
                                                onChange={(e) => {
                                                  if (e.target.checked) {
                                                    setSelectedDebours(new Set(getDeboursToDisplay().map((_, i) => i)));
                                                  } else {
                                                    setSelectedDebours(new Set());
                                                  }
                                                }}
                                                checked={selectedDebours.size === getDeboursToDisplay().length && getDeboursToDisplay().length > 0}
                                              />
                                            </th>
                                            <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>DÉBOURS</th>
                                            <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>CATÉGORIE</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>UOM</th>
                                            <th colSpan={7} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>FICHE FINANCIÈRE</th>
                                            <th colSpan={7} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>CLOTURE</th>
                                            <th colSpan={2} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#fff3cd' }}>ECART</th>
                                            {isEditingTables && <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>Actions</th>}
                                          </tr>
                                          <tr style={{ background: '#f8f9fa', position: 'sticky', top: '28px', zIndex: '2' }}>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}></th>
                                            <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', background: '#f8f9fa' }}>DÉBOURS</th>
                                            <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', background: '#f8f9fa' }}>CAT</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>UOM</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>TVA</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>Q</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>PA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>PV</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>TA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>TV</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>M</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_Q</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_PA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_PV</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_TA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_TV</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_M</th>
                                            <th colSpan={2} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#fff3cd' }}>E_TA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#fff3cd' }}>E_TV</th>
                                            {isEditingTables && <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}></th>}
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {getDeboursToDisplay().map((debours: any, index: number) => (
                                            <tr key={index} style={{
                                              backgroundColor: debours.facture ? '#d4edda' : 'white' // Vert clair si facturé
                                            }}>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                                {debours.facture ? (
                                                  <span style={{ 
                                                    fontSize: '11px', 
                                                    color: '#155724',
                                                    fontWeight: '600',
                                                    textAlign: 'center',
                                                    display: 'block'
                                                  }}>
                                                    {debours.numero_facture}
                                                  </span>
                                                ) : (
                                                  <input
                                                    type="checkbox"
                                                    style={{ transform: 'scale(1.2)' }}
                                                    checked={selectedDebours.has(index)}
                                                    onChange={() => toggleDeboursSelection(index)}
                                                  />
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <select
                                                    value={debours.DÉBOURS || ''}
                                                    onChange={(e) => {
                                                      const selectedValue = e.target.value;
                                                      const selectedLibelle = libelles.find(l => l.charge === selectedValue);
                                                      
                                                      const updated = [...editableDebours];
                                                      updated[index] = { ...updated[index], DÉBOURS: selectedValue };
                                                      
                                                      if (selectedLibelle) {
                                                        updated[index] = { ...updated[index], UOM: selectedLibelle.uom };
                                                      }
                                                      
                                                      setEditableDebours(updated);
                                                    }}
                                                    style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px' }}
                                                  >
                                                    <option value="">Sélectionner un débours</option>
                                                    {getAvailableLibelles(index, true).map((libelle) => (
                                                      <option key={libelle.id} value={libelle.charge}>
                                                        {libelle.charge}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  typeof debours.DÉBOURS === 'object' ? JSON.stringify(debours.DÉBOURS) : (debours.DÉBOURS || '')
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <select
                                                    value={debours.CATÉGORIE || ''}
                                                    onChange={(e) => updateDeboursField(index, 'CATÉGORIE', e.target.value)}
                                                    style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px' }}
                                                  >
                                                    <option value="">Sélectionner une catégorie</option>
                                                    {categories.map((categorie) => (
                                                      <option key={categorie.id} value={categorie.categorie}>
                                                        {categorie.categorie}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  typeof debours.CATÉGORIE === 'object' ? JSON.stringify(debours.CATÉGORIE) : (debours.CATÉGORIE || '')
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <select
                                                    value={debours.UOM || ''}
                                                    onChange={(e) => updateDeboursField(index, 'UOM', e.target.value)}
                                                    style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center' }}
                                                  >
                                                    <option value="">Sélectionner UOM</option>
                                                    {uoms.map((uom) => (
                                                      <option key={uom.id} value={uom.uom}>
                                                        {uom.uom}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  typeof debours.UOM === 'object' ? JSON.stringify(debours.UOM) : (debours.UOM || '')
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="checkbox"
                                                    checked={debours.TVA || false}
                                                    onChange={(e) => updateDeboursField(index, 'TVA', e.target.checked)}
                                                    style={{ transform: 'scale(1.2)' }}
                                                  />
                                                ) : (
                                                  debours.TVA ? '✓' : ''
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={debours.QTÉ || 0}
                                                    onChange={(e) => updateDeboursField(index, 'QTÉ', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '60px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  debours.QTÉ
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={debours.PU_ACHAT || 0}
                                                    onChange={(e) => updateDeboursField(index, 'PU_ACHAT', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(debours.PU_ACHAT || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={debours.PU_VENTE || 0}
                                                    onChange={(e) => updateDeboursField(index, 'PU_VENTE', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(debours.PU_VENTE || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px' }}>
                                                {formatNumber(debours.TTC_ACHAT || 0)}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px' }}>
                                                {formatNumber(debours.TTC_VENTE || 0)}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                                                {formatNumber((debours.TTC_VENTE || 0) - (debours.TTC_ACHAT || 0))}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={debours.C_QTÉ || debours.Q || 0}
                                                    onChange={(e) => {
                                                      updateDeboursField(index, 'C_QTÉ', parseFloat(e.target.value) || 0);
                                                      updateDeboursField(index, 'Q', parseFloat(e.target.value) || 0);
                                                    }}
                                                    style={{ width: '60px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  debours.C_QTÉ || debours.Q || 0
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={debours.C_PA || 0}
                                                    onChange={(e) => updateDeboursField(index, 'C_PA', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(debours.C_PA || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={debours.C_PU_ACHAT || 0}
                                                    onChange={(e) => updateDeboursField(index, 'C_PU_ACHAT', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(debours.C_PU_ACHAT || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={debours.C_PU_VENTE || 0}
                                                    onChange={(e) => updateDeboursField(index, 'C_PU_VENTE', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(debours.C_PU_VENTE || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px', background: '#f8f9fa' }}>
                                                {formatNumber(debours.C_TTC_ACHAT || 0)}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px', background: '#f8f9fa' }}>
                                                {formatNumber(debours.C_TTC_VENTE || 0)}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600', background: '#f8f9fa' }}>
                                                {formatNumber((debours.C_TTC_VENTE || 0) - (debours.C_TTC_ACHAT || 0))}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px', background: '#fff3cd' }}>
                                                {formatNumber((debours.C_TTC_ACHAT || 0) - (debours.TTC_ACHAT || 0))}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px', background: '#fff3cd' }}>
                                                {formatNumber((debours.C_TTC_VENTE || 0) - (debours.TTC_VENTE || 0))}
                                              </td>
                                              {isEditingTables && (
                                                <td style={{ padding: '6px', border: '1px solid #dee2e6', textAlign: 'center' }}>
                                                  <button
                                                    onClick={() => deleteDeboursRow(index)}
                                                    style={{
                                                      backgroundColor: '#dc3545',
                                                      color: 'white',
                                                      border: 'none',
                                                      borderRadius: '4px',
                                                      padding: '4px 8px',
                                                      cursor: 'pointer',
                                                      fontSize: '11px'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                      e.currentTarget.style.backgroundColor = '#c82333';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                      e.currentTarget.style.backgroundColor = '#dc3545';
                                                    }}
                                                  >
                                                    <i className="fas fa-trash"></i>
                                                  </button>
                                                </td>
                                              )}
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>

                                  {/* Prestations */}
                                  <div style={{
                                    background: 'white',
                                    borderRadius: '8px',
                                    padding: '20px',
                                    border: '1px solid #e9ecef',
                                    maxHeight: '250px',
                                    overflowY: 'auto'
                                  }}>
                                    <div style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      fontSize: '16px',
                                      fontWeight: 'normal',
                                      color: '#8b0000',
                                      borderBottom: '2px solid #8b0000',
                                      paddingBottom: '8px',
                                      marginBottom: '16px',
                                      position: 'sticky',
                                      top: '0',
                                      background: 'white',
                                      zIndex: '1'
                                    }}>
                                      <span>Prestations</span>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        {isEditingTables && (
                                          <button
                                            onClick={addPrestationRow}
                                            style={{
                                              padding: '6px 12px',
                                              fontSize: '11px',
                                              backgroundColor: '#28a745',
                                              color: 'white',
                                              border: 'none',
                                              borderRadius: '4px',
                                              cursor: 'pointer',
                                              transition: 'all 0.2s'
                                            }}
                                            onMouseEnter={(e) => {
                                              e.currentTarget.style.backgroundColor = '#218838';
                                            }}
                                            onMouseLeave={(e) => {
                                              e.currentTarget.style.backgroundColor = '#28a745';
                                            }}
                                            title="Ajouter une ligne de prestation"
                                          >
                                            <i className="fas fa-plus" style={{ marginRight: '4px' }}></i>
                                            Ajouter une ligne
                                          </button>
                                        )}
                                        
                                        <button
                                          onClick={() => setIsPrestationsCollapsed(!isPrestationsCollapsed)}
                                          style={{
                                            background: 'none',
                                            border: 'none',
                                            cursor: 'pointer',
                                            padding: '4px',
                                            borderRadius: '4px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            transition: 'all 0.2s'
                                          }}
                                          onMouseEnter={(e) => {
                                            e.currentTarget.style.backgroundColor = '#f0f0f0';
                                          }}
                                          onMouseLeave={(e) => {
                                            e.currentTarget.style.backgroundColor = 'none';
                                          }}
                                          title={isPrestationsCollapsed ? "Déplier" : "Replier"}
                                        >
                                          <i 
                                            className={`fas fa-chevron-${isPrestationsCollapsed ? 'down' : 'up'}`}
                                            style={{
                                              fontSize: '14px',
                                              color: '#8b0000',
                                              transition: 'transform 0.2s'
                                            }}
                                          ></i>
                                        </button>
                                      </div>
                                    </div>
                                    
                                    <div style={{
                                      display: isPrestationsCollapsed ? 'none' : 'block',
                                      overflowX: 'auto'
                                    }}>
                                      <table style={{
                                        width: '100%',
                                        borderCollapse: 'collapse',
                                        fontSize: '11px'
                                      }}>
                                        <thead>
                                          <tr style={{ background: '#f8f9fa', position: 'sticky', top: '0', zIndex: '3' }}>
                                            <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>PRESTATION</th>
                                            <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>CATÉGORIE</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>UOM</th>
                                            <th colSpan={7} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>FICHE FINANCIÈRE</th>
                                            <th colSpan={6} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>CLOTURE</th>
                                            <th colSpan={2} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#fff3cd' }}>ECART</th>
                                            {isEditingTables && <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>Actions</th>}
                                          </tr>
                                          <tr style={{ background: '#f8f9fa', position: 'sticky', top: '28px', zIndex: '2' }}>
                                            <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', background: '#f8f9fa' }}>PRESTATION</th>
                                            <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', background: '#f8f9fa' }}>CAT</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>UOM</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>TVA</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>Q</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>PA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>PV</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>TA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>TV</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>M</th>
                                            <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_Q</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_PA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_PV</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_TA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_TV</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_M</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#fff3cd' }}>E_TA</th>
                                            <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#fff3cd' }}>E_TV</th>
                                            {isEditingTables && <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}></th>}
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {getPrestationsToDisplay().map((prestation: any, index: number) => (
                                            <tr key={index}>
                                              <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <select
                                                    value={prestation.PRESTATION || ''}
                                                    onChange={(e) => {
                                                      const selectedLibelle = prestations.find(l => l.charge === e.target.value);
                                                      updatePrestationField(index, 'PRESTATION', e.target.value);
                                                      if (selectedLibelle) {
                                                        updatePrestationField(index, 'UOM', selectedLibelle.uom);
                                                      }
                                                    }}
                                                    style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px' }}
                                                  >
                                                    <option value="">Sélectionner une prestation</option>
                                                    {getAvailableLibelles(index, false).map((libelle) => (
                                                      <option key={libelle.id} value={libelle.charge}>
                                                        {libelle.charge}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  typeof prestation.PRESTATION === 'object' ? JSON.stringify(prestation.PRESTATION) : (prestation.PRESTATION || '')
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <select
                                                    value={prestation.CATÉGORIE || ''}
                                                    onChange={(e) => updatePrestationField(index, 'CATÉGORIE', e.target.value)}
                                                    style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px' }}
                                                  >
                                                    <option value="">Sélectionner une catégorie</option>
                                                    {categories.map((categorie) => (
                                                      <option key={categorie.id} value={categorie.categorie}>
                                                        {categorie.categorie}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  typeof prestation.CATÉGORIE === 'object' ? JSON.stringify(prestation.CATÉGORIE) : (prestation.CATÉGORIE || '')
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <select
                                                    value={prestation.UOM || ''}
                                                    onChange={(e) => updatePrestationField(index, 'UOM', e.target.value)}
                                                    style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center' }}
                                                  >
                                                    <option value="">Sélectionner UOM</option>
                                                    {uoms.map((uom) => (
                                                      <option key={uom.id} value={uom.uom}>
                                                        {uom.uom}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  typeof prestation.UOM === 'object' ? JSON.stringify(prestation.UOM) : (prestation.UOM || '')
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="checkbox"
                                                    checked={prestation.TVA || false}
                                                    onChange={(e) => updatePrestationField(index, 'TVA', e.target.checked)}
                                                    style={{ transform: 'scale(1.2)' }}
                                                  />
                                                ) : (
                                                  prestation.TVA ? '✓' : ''
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={prestation.QTÉ || 0}
                                                    onChange={(e) => updatePrestationField(index, 'QTÉ', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '60px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  prestation.QTÉ
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={prestation.PU_ACHAT || 0}
                                                    onChange={(e) => updatePrestationField(index, 'PU_ACHAT', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(prestation.PU_ACHAT || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={prestation.PU_VENTE || 0}
                                                    onChange={(e) => updatePrestationField(index, 'PU_VENTE', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(prestation.PU_VENTE || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px' }}>
                                                {formatNumber(prestation.TTC_ACHAT || 0)}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px' }}>
                                                {formatNumber(prestation.TTC_VENTE || 0)}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                                                {formatNumber((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0))}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={prestation.C_QTÉ || 0}
                                                    onChange={(e) => updatePrestationField(index, 'C_QTÉ', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '60px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  prestation.C_QTÉ || 0
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={prestation.C_PU_ACHAT || 0}
                                                    onChange={(e) => updatePrestationField(index, 'C_PU_ACHAT', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(prestation.C_PU_ACHAT || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                                {isEditingTables ? (
                                                  <input
                                                    type="number"
                                                    value={prestation.C_PU_VENTE || 0}
                                                    onChange={(e) => updatePrestationField(index, 'C_PU_VENTE', parseFloat(e.target.value) || 0)}
                                                    style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                                  />
                                                ) : (
                                                  formatNumber(prestation.C_PU_VENTE || 0)
                                                )}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px', background: '#f8f9fa' }}>
                                                {formatNumber(prestation.C_TTC_ACHAT || 0)}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px', background: '#f8f9fa' }}>
                                                {formatNumber(prestation.C_TTC_VENTE || 0)}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600', background: '#f8f9fa' }}>
                                                {formatNumber((prestation.C_TTC_VENTE || 0) - (prestation.C_TTC_ACHAT || 0))}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px', background: '#fff3cd' }}>
                                                {formatNumber((prestation.C_TTC_ACHAT || 0) - (prestation.TTC_ACHAT || 0))}
                                              </td>
                                              <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px', background: '#fff3cd' }}>
                                                {formatNumber((prestation.C_TTC_VENTE || 0) - (prestation.TTC_VENTE || 0))}
                                              </td>
                                              {isEditingTables && (
                                                <td style={{ padding: '6px', border: '1px solid #dee2e6', textAlign: 'center' }}>
                                                  <button
                                                    onClick={() => deletePrestationRow(index)}
                                                    style={{
                                                      backgroundColor: '#dc3545',
                                                      color: 'white',
                                                      border: 'none',
                                                      borderRadius: '4px',
                                                      padding: '4px 8px',
                                                      cursor: 'pointer',
                                                      fontSize: '11px'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                      e.currentTarget.style.backgroundColor = '#c82333';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                      e.currentTarget.style.backgroundColor = '#dc3545';
                                                    }}
                                                  >
                                                    <i className="fas fa-trash"></i>
                                                  </button>
                                                </td>
                                              )}
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>

                                  {/* Récapitulatif */}
                                  <div style={{
                                    background: 'white',
                                    borderRadius: '8px',
                                    padding: '20px',
                                    border: '1px solid #e9ecef'
                                  }}>
                                    <div style={{
                                      fontSize: '16px',
                                      fontWeight: 'normal',
                                      color: '#8b0000',
                                      borderBottom: '2px solid #8b0000',
                                      paddingBottom: '8px',
                                      marginBottom: '20px'
                                    }}>
                                      Récapitulatif
                                    </div>
                                    
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                                      <div style={{
                                        background: '#ffffff',
                                        padding: '16px',
                                        borderRadius: '0px',
                                        textAlign: 'center',
                                        border: '1px solid #dee2e6',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                      }}>
                                        <div style={{ fontSize: '12px', color: '#00796b', marginBottom: '5px', fontWeight: '500' }}>
                                          TOTAL DÉBOURS ACHAT
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#00695c' }}>
                                          {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0))}
                                        </div>
                                      </div>
                                      
                                      <div style={{
                                        background: '#ffffff',
                                        padding: '16px',
                                        borderRadius: '0px',
                                        textAlign: 'center',
                                        border: '1px solid #dee2e6',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                      }}>
                                        <div style={{ fontSize: '12px', color: '#7b1fa2', marginBottom: '5px', fontWeight: '500' }}>
                                          TOTAL DÉBOURS VENTE
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#6a1b9a' }}>
                                          {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0))}
                                        </div>
                                      </div>
                                      
                                      <div style={{
                                        background: '#ffffff',
                                        padding: '16px',
                                        borderRadius: '0px',
                                        textAlign: 'center',
                                        border: '1px solid #dee2e6',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                      }}>
                                        <div style={{ fontSize: '12px', color: '#388e3c', marginBottom: '5px', fontWeight: '500' }}>
                                          MARGE DÉBOURS
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#2e7d32' }}>
                                          {formatNumber(
                                            getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0) -
                                            getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0)
                                          )}
                                        </div>
                                      </div>
                                      
                                      <div style={{
                                        background: '#ffffff',
                                        padding: '16px',
                                        borderRadius: '0px',
                                        textAlign: 'center',
                                        border: '1px solid #dee2e6',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                      }}>
                                        <div style={{ fontSize: '12px', color: '#f57c00', marginBottom: '5px', fontWeight: '500' }}>
                                          PRESTATIONS
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#ef6c00' }}>
                                          {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0))}
                                        </div>
                                      </div>

                                      <div style={{
                                        background: '#ffffff',
                                        padding: '16px',
                                        borderRadius: '0px',
                                        textAlign: 'center',
                                        border: '1px solid #dee2e6',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                      }}>
                                        <div style={{ fontSize: '12px', color: '#c2185b', marginBottom: '5px', fontWeight: '500' }}>
                                          TOTAL TVA
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#ad1457' }}>
                                          {formatNumber(
                                            getDeboursToDisplay().reduce((sum: number, debours: any) => {
                                              if (debours.TVA === true) {
                                                return sum + (debours.C_TTC_VENTE || 0) * 0.16;
                                              }
                                              return sum;
                                            }, 0) +
                                            getPrestationsToDisplay().reduce((sum: number, prestation: any) => {
                                              if (prestation.TVA === true) {
                                                return sum + (prestation.C_TTC_VENTE || 0) * 0.16;
                                              }
                                              return sum;
                                            }, 0)
                                          )}
                                        </div>
                                      </div>
                                      
                                      <div style={{
                                        background: '#ffffff',
                                        padding: '16px',
                                        borderRadius: '0px',
                                        textAlign: 'center',
                                        border: '1px solid #dee2e6',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                      }}>
                                        <div style={{ fontSize: '12px', color: '#00796b', marginBottom: '5px', fontWeight: '500' }}>
                                          MARGE GLOBALE
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#00695c' }}>
                                          {formatNumber(
                                            (getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0) -
                                             getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0)) +
                                            getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0)
                                          )}
                                        </div>
                                      </div>
                                      
                                      <div style={{
                                        background: '#ffffff',
                                        padding: '16px',
                                        borderRadius: '0px',
                                        textAlign: 'center',
                                        border: '1px solid #dee2e6',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                      }}>
                                        <div style={{ fontSize: '12px', color: '#7b1fa2', marginBottom: '5px', fontWeight: '500' }}>
                                          % MARGE
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#6a1b9a' }}>
                                          {(() => {
                                            const totalAchat = getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0);
                                            const totalMarge = (getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0) -
                                                             getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0)) +
                                                            getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0);
                                            return totalAchat > 0 ? `${(totalMarge / totalAchat * 100).toFixed(1)}%` : '0.0%';
                                          })()}
                                        </div>
                                      </div>
                                      
                                      <div style={{
                                        background: '#ffffff',
                                        padding: '16px',
                                        borderRadius: '0px',
                                        textAlign: 'center',
                                        border: '1px solid #dee2e6',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                      }}>
                                        <div style={{ fontSize: '12px', color: '#3f51b5', marginBottom: '5px', fontWeight: '500' }}>
                                          TOTAL À FACTURER
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#303f9f' }}>
                                          {formatNumber(
                                            getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0) +
                                            getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0)
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}

                            {activeDeboursSubTab === 'debours' && (
                              <div style={{ padding: '20px' }}>
                                {/* 1. Factures fournisseurs */}
                                <div style={{ marginBottom: '20px' }}>
                                  <div 
                                    style={{ 
                                      fontSize: '16px', 
                                      fontWeight: '600', 
                                      marginBottom: '12px', 
                                      color: '#8B0000',
                                      borderBottom: '2px solid #8B0000',
                                      paddingBottom: '8px',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center'
                                    }}
                                    onClick={() => toggleCategory('facturesFournisseurs')}
                                  >
                                    <span>1. Factures fournisseurs</span>
                                    <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                                      {categoriesCollapsed.facturesFournisseurs ? '▶' : '▼'}
                                    </span>
                                  </div>
                                  <div style={{ 
                                    display: categoriesCollapsed.facturesFournisseurs ? 'none' : 'block',
                                    marginTop: '12px'
                                  }}>
                                    {/* Bouton de test pour diagnostiquer */}
                                    <div style={{ marginBottom: '12px', padding: '10px', backgroundColor: '#f8f9fa', borderRadius: '4px' }}>
                                      <button
                                        onClick={async () => {
                                          console.log('🔍 Test diagnostic débours...');
                                          const deboursState = await factureFournisseurService.checkDeboursState(dossierNumber!);
                                          console.log('📊 Résultat diagnostic:', deboursState);
                                          alert(`Diagnostic: ${deboursState ? deboursState.length + ' débours trouvés' : 'Aucun débours'} - Voir console pour détails`);
                                        }}
                                        style={{
                                          padding: '8px 16px',
                                          backgroundColor: '#007bff',
                                          color: 'white',
                                          border: 'none',
                                          borderRadius: '4px',
                                          cursor: 'pointer',
                                          fontSize: '12px'
                                        }}
                                      >
                                        🔍 Diagnostiquer les débours
                                      </button>
                                    </div>
                                    
                                    {loadingFactures ? (
                                      <div style={{ textAlign: 'center', padding: '20px' }}>
                                        <div>Chargement...</div>
                                      </div>
                                    ) : (
                                      <>
                                        <table style={{
                                          width: '100%',
                                          borderCollapse: 'collapse',
                                          fontSize: '12px',
                                          backgroundColor: 'white'
                                        }}>
                                          <thead>
                                            <tr style={{ background: '#f8f9fa' }}>
                                              <th style={{ padding: '8px', textAlign: 'left', border: '1px solid #dee2e6' }}>N°</th>
                                              <th style={{ padding: '8px', textAlign: 'left', border: '1px solid #dee2e6' }}>N°facture</th>
                                              <th style={{ padding: '8px', textAlign: 'left', border: '1px solid #dee2e6' }}>Fournisseur</th>
                                              <th style={{ padding: '8px', textAlign: 'left', border: '1px solid #dee2e6' }}>Catégorie charge</th>
                                              <th style={{ padding: '8px', textAlign: 'right', border: '1px solid #dee2e6' }}>Montant & Devise</th>
                                              <th style={{ padding: '8px', textAlign: 'left', border: '1px solid #dee2e6' }}>Date réception</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {facturesFournisseurs.length === 0 ? (
                                              <tr>
                                                <td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: '#6c757d' }}>
                                                  Aucune facture trouvée
                                                </td>
                                              </tr>
                                            ) : (
                                              facturesFournisseurs.map((facture, index) => (
                                                <tr key={facture.id}>
                                                  <td style={{ padding: '8px', border: '1px solid #dee2e6' }}>{index + 1}</td>
                                                  <td style={{ padding: '8px', border: '1px solid #dee2e6' }}>{facture.numero_facture}</td>
                                                  <td style={{ padding: '8px', border: '1px solid #dee2e6' }}>{facture.fournisseur}</td>
                                                  <td style={{ padding: '8px', border: '1px solid #dee2e6' }}>{facture.categorie_charge}</td>
                                                  <td style={{ padding: '8px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                                                    {facture.montant?.toLocaleString()} {facture.devise}
                                                  </td>
                                                  <td style={{ padding: '8px', border: '1px solid #dee2e6' }}>
                                                    {new Date(facture.date_reception_facture).toLocaleDateString()}
                                                  </td>
                                                </tr>
                                              ))
                                            )}
                                          </tbody>
                                        </table>
                                        
                                        {/* Total par devise */}
                                        {Object.keys(facturesTotal).length > 0 && (
                                          <div style={{
                                            marginTop: '12px',
                                            padding: '10px',
                                            backgroundColor: '#f8f9fa',
                                            borderRadius: '4px',
                                            textAlign: 'right',
                                            fontSize: '14px',
                                            fontWeight: '600'
                                          }}>
                                            Total: {Object.entries(facturesTotal).map(([devise, montant]) => 
                                              `${montant.toLocaleString()} ${devise}`
                                            ).join(' + ')}
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </div>

                                {/* 2. Bulletin de liquidation */}
                                <div style={{ marginBottom: '20px' }}>
                                  <div 
                                    style={{ 
                                      fontSize: '16px', 
                                      fontWeight: '600', 
                                      marginBottom: '12px', 
                                      color: '#8B0000',
                                      borderBottom: '2px solid #8B0000',
                                      paddingBottom: '8px',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center'
                                    }}
                                    onClick={() => toggleCategory('bulletinLiquidation')}
                                  >
                                    <span>2. Bulletin de liquidation</span>
                                    <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                                      {categoriesCollapsed.bulletinLiquidation ? '▶' : '▼'}
                                    </span>
                                  </div>
                                  <div style={{ 
                                    display: categoriesCollapsed.bulletinLiquidation ? 'none' : 'block',
                                    marginTop: '12px'
                                  }}>
                                    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#6c757d' }}>
                                      <div style={{ fontSize: '24px', marginBottom: '10px' }}>📋</div>
                                      <p>Bulletin de liquidation - En développement</p>
                                    </div>
                                  </div>
                                </div>

                                {/* 3. Bon de caisse */}
                                <div style={{ marginBottom: '20px' }}>
                                  <div 
                                    style={{ 
                                      fontSize: '16px', 
                                      fontWeight: '600', 
                                      marginBottom: '12px', 
                                      color: '#8B0000',
                                      borderBottom: '2px solid #8B0000',
                                      paddingBottom: '8px',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center'
                                    }}
                                    onClick={() => toggleCategory('bonCaisse')}
                                  >
                                    <span>3. Bon de caisse</span>
                                    <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                                      {categoriesCollapsed.bonCaisse ? '▶' : '▼'}
                                    </span>
                                  </div>
                                  <div style={{ 
                                    display: categoriesCollapsed.bonCaisse ? 'none' : 'block',
                                    marginTop: '12px'
                                  }}>
                                    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#6c757d' }}>
                                      <div style={{ fontSize: '24px', marginBottom: '10px' }}>💵</div>
                                      <p>Bon de caisse - En développement</p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {activeTab === 'livraison' && (
                        <div style={{ padding: '20px' }}>
                          {/* Section de progression au-dessus du titre */}
                          <div style={{ marginBottom: '20px' }}>
                            <div style={{ 
                              display: 'flex', 
                              justifyContent: 'flex-end', 
                              alignItems: 'center',
                              gap: '10px'
                            }}>
                              {/* Barre de progression */}
                              <div style={{
                                width: '200px',
                                height: '8px',
                                backgroundColor: '#e9ecef',
                                borderRadius: '4px',
                                overflow: 'hidden'
                              }}>
                                <div style={{
                                  width: `${livraisonProgress}%`,
                                  height: '100%',
                                  backgroundColor: livraisonProgress === 100 ? '#28a745' : livraisonProgress >= 50 ? '#ffc107' : '#dc3545',
                                  transition: 'width 0.3s ease',
                                  borderRadius: '4px'
                                }}></div>
                              </div>
                              
                              {/* Pourcentage */}
                              <div style={{
                                backgroundColor: livraisonProgress === 100 ? '#28a745' : livraisonProgress >= 50 ? '#ffc107' : '#dc3545',
                                color: 'white',
                                fontSize: '12px',
                                fontWeight: 'normal',
                                padding: '4px 8px',
                                borderRadius: '12px',
                                minWidth: '35px',
                                textAlign: 'center'
                              }}>
                                {livraisonProgress}%
                              </div>
                            </div>
                          </div>
                          
                          
                          {/* Titre */}
                          <h3 style={{ 
                            color: '#8b0000', 
                            fontSize: '18px',
                            fontWeight: 'normal',
                            margin: '0 0 20px 0',
                            borderBottom: '2px solid #8b0000',
                            paddingBottom: '10px'
                          }}>
                            Informations de Livraison
                          </h3>
                          
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                            {/* Date de livraison */}
                            <div>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                                Date de livraison *
                              </label>
                              <input
                                type="datetime-local"
                                value={livraisonForm.date_livraison}
                                onChange={(e) => setLivraisonForm({...livraisonForm, date_livraison: e.target.value})}
                                disabled={isLivraisonSaved}
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  border: '1px solid #ced4da',
                                  borderRadius: '4px',
                                  fontSize: '14px',
                                  backgroundColor: isLivraisonSaved ? '#f8f9fa' : 'white',
                                  cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                                }}
                              />
                            </div>
                            
                            {/* Lieu de livraison */}
                            <div>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                                Lieu de livraison <span style={{ color: '#dc3545' }}>*</span>
                              </label>
                              <textarea
                                value={livraisonForm.lieu_livraison}
                                onChange={(e) => setLivraisonForm({...livraisonForm, lieu_livraison: e.target.value})}
                                required
                                disabled={isLivraisonSaved}
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  border: '1px solid #ced4da',
                                  borderRadius: '4px',
                                  fontSize: '14px',
                                  resize: 'vertical',
                                  backgroundColor: isLivraisonSaved ? '#f8f9fa' : (!livraisonForm.lieu_livraison.trim() ? '#fff5f5' : 'white'),
                                  borderColor: isLivraisonSaved ? '#ced4da' : (!livraisonForm.lieu_livraison.trim() ? '#dc3545' : '#ced4da'),
                                  cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                                }}
                              />
                            </div>
                            
                            {/* Site de livraison */}
                            <div>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                                Site de livraison <span style={{ color: '#dc3545' }}>*</span>
                              </label>
                              <textarea
                                value={livraisonForm.site_livraison}
                                onChange={(e) => setLivraisonForm({...livraisonForm, site_livraison: e.target.value})}
                                required
                                disabled={isLivraisonSaved}
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  border: '1px solid #ced4da',
                                  borderRadius: '4px',
                                  fontSize: '14px',
                                  resize: 'vertical',
                                  backgroundColor: isLivraisonSaved ? '#f8f9fa' : (!livraisonForm.site_livraison.trim() ? '#fff5f5' : 'white'),
                                  borderColor: isLivraisonSaved ? '#ced4da' : (!livraisonForm.site_livraison.trim() ? '#dc3545' : '#ced4da'),
                                  cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                                }}
                              />
                            </div>
                          </div>

                          <h4 style={{ 
                            color: '#8b0000', 
                            fontSize: '16px',
                            fontWeight: 'normal',
                            marginBottom: '15px',
                            marginTop: '20px',
                            borderBottom: '2px solid #8b0000',
                            paddingBottom: '8px'
                          }}>
                            Information du réceptionnaire
                          </h4>
                          
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                            {/* Nom du réceptionnaire */}
                            <div>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                                Nom du réceptionnaire <span style={{ color: '#dc3545' }}>*</span>
                              </label>
                              <input
                                type="text"
                                value={livraisonForm.nom_receptionnaire}
                                onChange={(e) => setLivraisonForm({...livraisonForm, nom_receptionnaire: e.target.value})}
                                required
                                disabled={isLivraisonSaved}
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  border: '1px solid #ced4da',
                                  borderRadius: '4px',
                                  fontSize: '14px',
                                  backgroundColor: isLivraisonSaved ? '#f8f9fa' : (!livraisonForm.nom_receptionnaire.trim() ? '#fff5f5' : 'white'),
                                  borderColor: isLivraisonSaved ? '#ced4da' : (!livraisonForm.nom_receptionnaire.trim() ? '#dc3545' : '#ced4da'),
                                  cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                                }}
                              />
                            </div>
                            
                            {/* Fonction */}
                            <div>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                                Fonction <span style={{ color: '#dc3545' }}>*</span>
                              </label>
                              <input
                                type="text"
                                value={livraisonForm.fonction}
                                onChange={(e) => setLivraisonForm({...livraisonForm, fonction: e.target.value})}
                                required
                                disabled={isLivraisonSaved}
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  border: '1px solid #ced4da',
                                  borderRadius: '4px',
                                  fontSize: '14px',
                                  backgroundColor: isLivraisonSaved ? '#f8f9fa' : (!livraisonForm.fonction.trim() ? '#fff5f5' : 'white'),
                                  borderColor: isLivraisonSaved ? '#ced4da' : (!livraisonForm.fonction.trim() ? '#dc3545' : '#ced4da'),
                                  cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                                }}
                              />
                            </div>
                          </div>

                          <h4 style={{ 
                            color: '#8b0000', 
                            fontSize: '16px',
                            fontWeight: 'normal',
                            marginBottom: '15px',
                            marginTop: '20px',
                            borderBottom: '2px solid #8b0000',
                            paddingBottom: '8px'
                          }}>
                            Statut et quantité
                          </h4>
                          
                          <div style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                              Statut de livraison <span style={{ color: '#dc3545' }}>*</span>
                            </label>
                            <select
                              value={livraisonForm.statut_livraison}
                              onChange={(e) => setLivraisonForm({...livraisonForm, statut_livraison: e.target.value})}
                              required
                              disabled={isLivraisonSaved}
                              style={{
                                width: '100%',
                                padding: '8px 12px',
                                border: '1px solid #ced4da',
                                borderRadius: '4px',
                                fontSize: '14px',
                                backgroundColor: isLivraisonSaved ? '#f8f9fa' : (!livraisonForm.statut_livraison ? '#fff5f5' : 'white'),
                                borderColor: isLivraisonSaved ? '#ced4da' : (!livraisonForm.statut_livraison ? '#dc3545' : '#ced4da'),
                                cursor: isLivraisonSaved ? 'not-allowed' : 'pointer'
                              }}
                            >
                              <option value="">Sélectionner...</option>
                              <option value="Livraison complete">Livraison complète</option>
                              <option value="Livraison partielle">Livraison partielle</option>
                              <option value="Livraison avec reserve">Livraison avec réserve</option>
                              <option value="Refuse">Refusé</option>
                              <option value="Non livre">Non livré</option>
                            </select>
                          </div>

                          <div style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                              Quantité
                            </label>
                            <table style={{ 
                              width: '100%', 
                              borderCollapse: 'collapse',
                              border: '1px solid #ced4da',
                              fontSize: '14px'
                            }}>
                              <thead>
                                <tr style={{ backgroundColor: '#f8f9fa' }}>
                                  <th style={{ 
                                    padding: '8px 12px', 
                                    textAlign: 'left',
                                    fontWeight: 'normal',
                                    color: '#495057',
                                    border: '1px solid #ced4da',
                                    fontSize: '13px'
                                  }}>
                                    Prévue
                                  </th>
                                  <th style={{ 
                                    padding: '8px 12px', 
                                    textAlign: 'left',
                                    fontWeight: 'normal',
                                    color: '#495057',
                                    border: '1px solid #ced4da',
                                    fontSize: '13px'
                                  }}>
                                    Livrée
                                  </th>
                                  <th style={{ 
                                    padding: '8px 12px', 
                                    textAlign: 'left',
                                    fontWeight: 'normal',
                                    color: '#495057',
                                    border: '1px solid #ced4da',
                                    fontSize: '13px'
                                  }}>
                                    Reste à livrer
                                  </th>
                                  <th style={{ 
                                    padding: '8px 12px', 
                                    textAlign: 'left',
                                    fontWeight: 'normal',
                                    color: '#495057',
                                    border: '1px solid #ced4da',
                                    fontSize: '13px'
                                  }}>
                                    POD (file)
                                  </th>
                                  <th style={{ 
                                    padding: '8px 12px', 
                                    textAlign: 'left',
                                    fontWeight: 'normal',
                                    color: '#495057',
                                    border: '1px solid #ced4da',
                                    fontSize: '13px'
                                  }}>
                                    Date POD
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {livraisonForm.quantite_livree.map((quantite, index) => {
                                  const prevue = parseFloat(quantite.prevue) || 0;
                                  const livre = parseFloat(quantite.livre) || 0;
                                  const reste = prevue - livre;
                                  
                                  return (
                                    <tr key={index}>
                                      <td style={{ 
                                        padding: '8px 12px', 
                                        border: '1px solid #ced4da',
                                        verticalAlign: 'middle'
                                      }}>
                                        <input
                                          type="text"
                                          value={quantite.prevue}
                                          onChange={(e) => gererLignesQuantite(index, 'prevue', e.target.value)}
                                          disabled={isLivraisonSaved || (index > 0 && quantite.prevue === reste.toString())}
                                          style={{
                                            width: '100%',
                                            padding: '4px 8px',
                                            border: '1px solid #e9ecef',
                                            borderRadius: '3px',
                                            fontSize: '13px',
                                            backgroundColor: isLivraisonSaved ? '#f8f9fa' : ((index > 0 && quantite.prevue === reste.toString()) ? '#f8f9fa' : 'white'),
                                            cursor: (isLivraisonSaved || (index > 0 && quantite.prevue === reste.toString())) ? 'not-allowed' : 'text'
                                          }}
                                        />
                                      </td>
                                      <td style={{ 
                                        padding: '8px 12px', 
                                        border: '1px solid #ced4da',
                                        verticalAlign: 'middle'
                                      }}>
                                        <input
                                          type="text"
                                          value={quantite.livre}
                                          onChange={(e) => gererLignesQuantite(index, 'livre', e.target.value)}
                                          disabled={isLivraisonSaved}
                                          style={{
                                            width: '100%',
                                            padding: '4px 8px',
                                            border: '1px solid #e9ecef',
                                            borderRadius: '3px',
                                            fontSize: '13px',
                                            backgroundColor: isLivraisonSaved ? '#f8f9fa' : 'white',
                                            cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                                          }}
                                        />
                                      </td>
                                      <td style={{ 
                                        padding: '8px 12px', 
                                        border: '1px solid #ced4da',
                                        verticalAlign: 'middle',
                                        backgroundColor: '#f8f9fa'
                                      }}>
                                        {reste.toString()}
                                      </td>
                                      <td style={{ 
                                        padding: '8px 12px', 
                                        border: '1px solid #ced4da',
                                        verticalAlign: 'middle'
                                      }}>
                                        <input
                                          type="file"
                                          onChange={(e) => {
                                            if (!isLivraisonSaved) {
                                              const newQuantite = [...livraisonForm.quantite_livree];
                                              newQuantite[index] = {...newQuantite[index], pod: e.target.files?.[0]?.name || ''};
                                              setLivraisonForm({...livraisonForm, quantite_livree: newQuantite});
                                            }
                                          }}
                                          disabled={isLivraisonSaved}
                                          style={{
                                            width: '100%',
                                            fontSize: '12px',
                                            cursor: isLivraisonSaved ? 'not-allowed' : 'pointer'
                                          }}
                                        />
                                      </td>
                                      <td style={{ 
                                        padding: '8px 12px', 
                                        border: '1px solid #ced4da',
                                        verticalAlign: 'middle'
                                      }}>
                                        <input
                                          type="date"
                                          value={quantite.date_pod}
                                          onChange={(e) => {
                                            if (!isLivraisonSaved) {
                                              const newQuantite = [...livraisonForm.quantite_livree];
                                              newQuantite[index] = {...newQuantite[index], date_pod: e.target.value};
                                              setLivraisonForm({...livraisonForm, quantite_livree: newQuantite});
                                            }
                                          }}
                                          disabled={isLivraisonSaved}
                                          style={{
                                            width: '100%',
                                            padding: '4px 8px',
                                            border: '1px solid #e9ecef',
                                            borderRadius: '3px',
                                            fontSize: '13px',
                                            backgroundColor: isLivraisonSaved ? '#f8f9fa' : 'white',
                                            cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                                          }}
                                        />
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {/* Logique pour ajouter automatiquement une ligne si reste > 0 */}
                          {(() => {
                            const derniereLigne = livraisonForm.quantite_livree[livraisonForm.quantite_livree.length - 1];
                            const prevue = parseFloat(derniereLigne?.prevue) || 0;
                            const livre = parseFloat(derniereLigne?.livre) || 0;
                            const reste = prevue - livre;
                            
                            // Si reste > 0 et pas déjà une ligne avec cette valeur comme prévue
                            if (reste > 0 && !livraisonForm.quantite_livree.some(q => q.prevue === reste.toString())) {
                              return (
                                <div style={{ marginTop: '10px', fontSize: '12px', color: '#6c757d' }}>
                                  <span>Ligne supplémentaire ajoutée pour le reste à livrer: {reste}</span>
                                </div>
                              );
                            }
                            return null;
                          })()}

                          <h4 style={{ 
                            color: '#8b0000', 
                            fontSize: '16px',
                            fontWeight: 'normal',
                            marginBottom: '15px',
                            marginTop: '20px',
                            borderBottom: '2px solid #8b0000',
                            paddingBottom: '8px'
                          }}>
                            État marchandise <span style={{ color: '#dc3545' }}>*</span>
                          </h4>
                          
                          <div style={{ 
                            display: 'grid', 
                            gridTemplateColumns: 'repeat(3, 1fr)', 
                            gap: '15px', 
                            marginBottom: '20px',
                            backgroundColor: '#f8f9fa',
                            padding: '15px',
                            borderRadius: '8px'
                          }}>
                            {Object.entries(livraisonForm.etat_marchandise).map(([key, value]) => (
                              <label key={key} style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '8px',
                                cursor: 'pointer',
                                padding: '5px',
                                borderRadius: '4px',
                                transition: 'background-color 0.2s'
                              }}>
                                <input
                                  type="checkbox"
                                  checked={value}
                                  onChange={(e) => {
                                    if (!isLivraisonSaved) {
                                      setLivraisonForm({
                                        ...livraisonForm, 
                                        etat_marchandise: {
                                          ...livraisonForm.etat_marchandise,
                                          [key]: e.target.checked
                                        }
                                      });
                                    }
                                  }}
                                  disabled={isLivraisonSaved}
                                  style={{ cursor: isLivraisonSaved ? 'not-allowed' : 'pointer' }}
                                />
                                <span style={{ fontSize: '14px', color: '#495057' }}>
                                  {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                </span>
                              </label>
                            ))}
                          </div>

                          <h4 style={{ 
                            color: '#8b0000', 
                            fontSize: '16px',
                            fontWeight: 'normal',
                            marginBottom: '15px',
                            marginTop: '20px',
                            borderBottom: '2px solid #8b0000',
                            paddingBottom: '8px'
                          }}>
                            Commentaires et incidents
                          </h4>
                          
                          <div style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                              Commentaire
                            </label>
                            <textarea
                              value={livraisonForm.commentaire}
                              onChange={(e) => {
                                if (!isLivraisonSaved) {
                                  setLivraisonForm({...livraisonForm, commentaire: e.target.value});
                                }
                              }}
                              rows={4}
                              disabled={isLivraisonSaved}
                              style={{
                                width: '100%',
                                padding: '8px 12px',
                                border: '1px solid #ced4da',
                                borderRadius: '4px',
                                fontSize: '14px',
                                resize: 'vertical',
                                backgroundColor: isLivraisonSaved ? '#f8f9fa' : 'white',
                                cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                              }}
                            />
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                            <div>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                                Incident <span style={{ color: '#dc3545' }}>*</span>
                              </label>
                              <div style={{ display: 'flex', gap: '20px' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                  <input
                                    type="radio"
                                    name="incident"
                                    value="oui"
                                    checked={livraisonForm.incident === 'oui'}
                                    onChange={(e) => {
                                      if (!isLivraisonSaved) {
                                        setLivraisonForm({...livraisonForm, incident: e.target.value});
                                      }
                                    }}
                                    required
                                    disabled={isLivraisonSaved}
                                    style={{ cursor: isLivraisonSaved ? 'not-allowed' : 'pointer' }}
                                  />
                                  <span style={{ fontSize: '14px', color: '#495057' }}>Oui</span>
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                  <input
                                    type="radio"
                                    name="incident"
                                    value="non"
                                    checked={livraisonForm.incident === 'non'}
                                    onChange={(e) => {
                                      if (!isLivraisonSaved) {
                                        setLivraisonForm({...livraisonForm, incident: e.target.value});
                                      }
                                    }}
                                    required
                                    disabled={isLivraisonSaved}
                                    style={{ cursor: isLivraisonSaved ? 'not-allowed' : 'pointer' }}
                                  />
                                  <span style={{ fontSize: '14px', color: '#495057' }}>Non</span>
                                </label>
                              </div>
                            </div>
                          </div>

                          {livraisonForm.incident === 'oui' && (
                            <div style={{ marginBottom: '20px' }}>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                                Détail de l'incident
                              </label>
                              <textarea
                                value={livraisonForm.detail_incident}
                                onChange={(e) => {
                                  if (!isLivraisonSaved) {
                                    setLivraisonForm({...livraisonForm, detail_incident: e.target.value});
                                  }
                                }}
                                rows={3}
                                disabled={isLivraisonSaved}
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  border: '1px solid #ced4da',
                                  borderRadius: '4px',
                                  fontSize: '14px',
                                  resize: 'vertical',
                                  backgroundColor: isLivraisonSaved ? '#f8f9fa' : 'white',
                                  cursor: isLivraisonSaved ? 'not-allowed' : 'text'
                                }}
                              />
                            </div>
                          )}

                          <div style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500', color: '#495057' }}>
                              Documents
                            </label>
                            <input
                              type="file"
                              onChange={(e) => {
                                if (!isLivraisonSaved) {
                                  setLivraisonForm({...livraisonForm, documents: e.target.files?.[0] || null});
                                }
                              }}
                              disabled={isLivraisonSaved}
                              style={{
                                width: '100%',
                                padding: '8px 12px',
                                border: '1px solid #ced4da',
                                borderRadius: '4px',
                                fontSize: '14px',
                                backgroundColor: isLivraisonSaved ? '#f8f9fa' : 'white',
                                cursor: isLivraisonSaved ? 'not-allowed' : 'pointer'
                              }}
                            />
                          </div>

                          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            {!isLivraisonSaved ? (
                            <button
                              onClick={() => {
                                const errors = validateLivraisonForm();
                                if (errors.length > 0) {
                                  alert('Veuillez remplir les champs obligatoires:\n\n' + errors.join('\n'));
                                  return;
                                }
                                saveLivraison();
                              }}
                              disabled={isSavingLivraison}
                              style={{
                                padding: '10px 20px',
                                background: 'linear-gradient(135deg, #28a745 0%, #20c997 50%, #17a2b8 100%)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: isSavingLivraison ? 'not-allowed' : 'pointer',
                                fontSize: '14px',
                                fontWeight: '500',
                                boxShadow: '0 2px 4px rgba(40, 167, 69, 0.3)',
                                transition: 'all 0.3s ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px'
                              }}
                              onMouseEnter={(e) => {
                                if (!isSavingLivraison) {
                                  const target = e.target as HTMLElement;
                                  target.style.background = 'linear-gradient(135deg, #218838 0%, #1ea085 50%, #138496 100%)';
                                  target.style.transform = 'translateY(-1px)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!isSavingLivraison) {
                                  const target = e.target as HTMLElement;
                                  target.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 50%, #17a2b8 100%)';
                                  target.style.transform = 'translateY(0)';
                                }
                              }}
                            >
                              {isSavingLivraison ? (
                                <>
                                  <div style={{
                                    width: '16px',
                                    height: '16px',
                                    border: '2px solid #ffffff',
                                    borderTop: '2px solid transparent',
                                    borderRadius: '50%',
                                    animation: 'spin 1s linear infinite'
                                  }}></div>
                                  Enregistrement...
                                </>
                              ) : (
                                'Sauvegarder la livraison'
                              )}
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                const errors = validateLivraisonForm();
                                if (errors.length > 0) {
                                  alert('Veuillez remplir les champs obligatoires:\n\n' + errors.join('\n'));
                                  return;
                                }
                                updateLivraison();
                              }}
                              style={{
                                padding: '10px 20px',
                                background: 'linear-gradient(135deg, #007bff 0%, #0056b3 50%, #004085 100%)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '14px',
                                fontWeight: '500',
                                boxShadow: '0 2px 4px rgba(0, 123, 255, 0.3)',
                                transition: 'all 0.3s ease'
                              }}
                              onMouseEnter={(e) => {
                                const target = e.target as HTMLElement;
                                target.style.background = 'linear-gradient(135deg, #0056b3 0%, #004085 50%, #003366 100%)';
                                target.style.transform = 'translateY(-1px)';
                              }}
                              onMouseLeave={(e) => {
                                const target = e.target as HTMLElement;
                                target.style.background = 'linear-gradient(135deg, #007bff 0%, #0056b3 50%, #004085 100%)';
                                target.style.transform = 'translateY(0)';
                              }}
                            >
                              Mettre à jour
                            </button>
                          )}
                          </div>
                        </div>
                      )}

                      {activeTab === 'cloture' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
                          {/* Contenu du RecapModal */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {/* Barre de progression et boutons d'action */}
                            <div style={{
                              background: 'white',
                              borderRadius: '8px',
                              padding: '16px 20px',
                              border: '1px solid #e9ecef',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center'
                            }}>
                              {/* Boutons à gauche */}
                              <div style={{ display: 'flex', gap: '8px' }}>
                                {!isEditingCloture ? (
                                  <button
                                    style={{
                                      padding: '8px 16px',
                                      border: '1px solid #007bff',
                                      borderRadius: '4px',
                                      backgroundColor: '#007bff',
                                      color: 'white',
                                      fontSize: '14px',
                                      fontWeight: '500',
                                      cursor: 'pointer',
                                      transition: 'all 0.2s ease'
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.backgroundColor = '#0056b3'
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.backgroundColor = '#007bff'
                                    }}
                                    onClick={() => {
                                      setIsEditingCloture(true);
                                      setIsEditingTables(true); // Activer le mode édition des tableaux
                                      
                                      // Pré-remplir le formulaire avec les données existantes de clotureData
                                      if (clotureData) {
                                        setClotureForm({
                                          date_cloture: clotureData.date_cloture || '',
                                          statut_cloture: clotureData.statut_cloture || '',
                                          notes_cloture: clotureData.notes_cloture || ''
                                        });
                                      } else {
                                        // Réinitialiser si pas de données de clôture
                                        setClotureForm({
                                          date_cloture: '',
                                          statut_cloture: '',
                                          notes_cloture: ''
                                        });
                                      }
                                    }}
                                  >
                                    Éditer
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      onClick={saveToClotureTable}
                                      disabled={isSaving}
                                      style={{
                                        padding: '8px 16px',
                                        border: '1px solid #28a745',
                                        borderRadius: '4px',
                                        backgroundColor: isSaving ? '#6c757d' : '#28a745',
                                        color: 'white',
                                        fontSize: '14px',
                                        cursor: isSaving ? 'not-allowed' : 'pointer'
                                      }}
                                    >
                                      {isSaving ? (
                                        <>
                                          <span 
                                            style={{
                                              display: 'inline-block',
                                              width: '12px',
                                              height: '12px',
                                              border: '2px solid #ffffff',
                                              borderTop: '2px solid transparent',
                                              borderRadius: '50%',
                                              animation: 'spin 1s linear infinite',
                                              marginRight: '8px'
                                            }}
                                          />
                                          Sauvegarde...
                                        </>
                                      ) : (
                                        'Sauvegarder'
                                      )}
                                    </button>
                                    <button
                                      onClick={() => {
                                        setIsEditingCloture(false);
                                        // NE PAS modifier la progression - garder l'état actuel
                                        // Annuler et fermer le mode édition des tableaux
                                        cancelEditingTables();
                                      }}
                                      style={{
                                        padding: '8px 16px',
                                        border: '1px solid #6c757d',
                                        borderRadius: '4px',
                                        backgroundColor: '#6c757d',
                                        color: 'white',
                                        fontSize: '14px',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      Annuler
                                    </button>
                                  </>
                                )}
                                {/* Icône d'actualisation des données de cloture */}
                                <button
                                  onClick={async () => {
                                    console.log('🔄 Actualisation manuelle des données de cloture...');
                                    setIsRefreshingCloture(true); // Activer le spinner
                                    try {
                                      const { data: clotureData, error: clotureError } = await supabase
                                        .from('cloture')
                                        .select('*')
                                        .eq('numero_dossier', dossierNumber)
                                        .single();
                                        
                                      if (!clotureError && clotureData) {
                                        console.log('✅ Données cloture actualisées:', clotureData);
                                        
                                        // Mettre à jour les données affichées (que ce soit en mode édition ou non)
                                        if (clotureData.debours) {
                                          const reloadedDebours = typeof clotureData.debours === 'string' 
                                            ? JSON.parse(clotureData.debours) 
                                            : clotureData.debours;
                                          setEditableDebours(reloadedDebours);
                                          setClotureDebours(reloadedDebours); // Stocker pour le mode non-édition
                                          console.log('📊 Débours rechargés:', reloadedDebours);
                                        }
                                        
                                        if (clotureData.prestation) {
                                          const reloadedPrestations = typeof clotureData.prestation === 'string' 
                                            ? JSON.parse(clotureData.prestation) 
                                            : clotureData.prestation;
                                          setEditablePrestations(reloadedPrestations);
                                          setCloturePrestations(reloadedPrestations); // Stocker pour le mode non-édition
                                          console.log('📊 Prestations rechargées:', reloadedPrestations);
                                        }
                                        
                                        // Mettre à jour la progression selon les données rechargées
                                      if (clotureData.date_cloture && clotureData.statut_cloture) {
                                        setClotureProgress(100);
                                        // setShowClotureForm(true); // NE PAS ouvrir le modal automatiquement
                                      } else if (clotureData.debours && clotureData.prestation) {
                                        setClotureProgress(25);
                                      }
                                      
                                      alert('Données de clôture actualisées avec succès !');
                                      } else {
                                        console.warn('⚠️ Aucune donnée de cloture trouvée');
                                        alert('Aucune donnée de clôture trouvée pour ce dossier');
                                      }
                                    } catch (error) {
                                      console.error('❌ Erreur lors de l\'actualisation:', error);
                                      alert('Erreur lors de l\'actualisation des données');
                                    } finally {
                                      setIsRefreshingCloture(false); // Désactiver le spinner
                                    }
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#007bff',
                                    cursor: 'pointer',
                                    padding: '6px 10px',
                                    borderRadius: '4px',
                                    fontSize: '12px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    transition: 'all 0.2s'
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.color = '#0056b3';
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.color = '#007bff';
                                  }}
                                  title="Actualiser les données de clôture"
                                >
                                  {isRefreshingCloture ? (
                                    <>
                                      <span 
                                        style={{
                                          display: 'inline-block',
                                          width: '10px',
                                          height: '10px',
                                          border: '1.5px solid #007bff',
                                          borderTop: '1.5px solid transparent',
                                          borderRadius: '50%',
                                          animation: 'spin 1s linear infinite',
                                          marginRight: '6px'
                                        }}
                                      />
                                      Actualisation...
                                    </>
                                  ) : (
                                    <>
                                      <i className="fas fa-sync-alt"></i>
                                      Actualiser
                                    </>
                                  )}
                                </button>
                              </div>

                              {/* Barre de progression à droite */}
                              <div style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '12px',
                                minWidth: '200px'
                              }}>
                                <span style={{ 
                                  fontSize: '12px', 
                                  color: '#6c757d',
                                  fontWeight: '500'
                                }}>
                                  Progression:
                                </span>
                                <div style={{
                                  flex: 1,
                                  height: '8px',
                                  backgroundColor: '#e9ecef',
                                  borderRadius: '4px',
                                  overflow: 'hidden',
                                  position: 'relative'
                                }}>
                                  <div style={{
                                    height: '100%',
                                    width: `${clotureProgress}%`,
                                    backgroundColor: clotureProgress === 100 ? '#28a745' : '#007bff',
                                    transition: 'width 0.3s ease',
                                    borderRadius: '4px'
                                  }}/>
                                </div>
                                <span style={{ 
                                  fontSize: '12px', 
                                  color: '#495057',
                                  fontWeight: 'normal',
                                  minWidth: '35px',
                                  textAlign: 'right'
                                }}>
                                  {clotureProgress}%
                                </span>
                              </div>
                            </div>

                            {/* Informations générales */}
                            <div style={{
                              background: 'white',
                              borderRadius: '8px',
                              padding: '20px',
                              border: '1px solid #e9ecef',
                              maxHeight: '200px',
                              overflowY: 'auto'
                            }}>
                              <div style={{
                                fontSize: '16px',
                                fontWeight: 'normal',
                                color: '#8b0000',
                                borderBottom: '2px solid #8b0000',
                                paddingBottom: '8px',
                                marginBottom: '16px',
                                position: 'sticky',
                                top: '0',
                                background: 'white',
                                zIndex: '1'
                              }}>
                                Informations générales
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', fontSize: '12px' }}>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Numéro de grille</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.code || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Type source</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.type_source || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Référence cotation</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.reference_source || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>PO Number</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.PO_number || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Bureau</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.bureau || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Client</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.client || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Service vendu</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.service_vendu || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Catégorie nature</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.categorie_nature || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Devise</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.devise || 'Non disponible'}</div>
                                </div>
                                <div>
                                  <div style={{ fontWeight: 'normal', color: '#6c757d', marginBottom: '4px' }}>Gestionnaire dossier</div>
                                  <div style={{ color: '#212529' }}>{grilleData?.gestionnaire_dossier || 'Non disponible'}</div>
                                </div>
                              </div>
                            </div>

                            {/* Débours Opérationnel */}
                            <div style={{
                              background: 'white',
                              borderRadius: '8px',
                              padding: '20px',
                              border: '1px solid #e9ecef',
                              maxHeight: '250px',
                              overflowY: 'auto'
                            }}>
                              {/* En-tête avec boutons de collapse et ajout */}
                              <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '16px',
                                fontWeight: 'normal',
                                color: '#8b0000',
                                borderBottom: '2px solid #8b0000',
                                paddingBottom: '8px',
                                marginBottom: '16px',
                                position: 'sticky',
                                top: '0',
                                background: 'white',
                                zIndex: '1'
                              }}>
                                <span>Débours Opérationnel</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  {/* Bouton Ajouter une ligne */}
                                  {isEditingTables && (
                                    <button
                                      onClick={addDeboursRow}
                                      style={{
                                        padding: '6px 12px',
                                        fontSize: '11px',
                                        backgroundColor: '#28a745',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.backgroundColor = '#218838';
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.backgroundColor = '#28a745';
                                      }}
                                      title="Ajouter une ligne de débours"
                                    >
                                      <i className="fas fa-plus" style={{ marginRight: '4px' }}></i>
                                      Ajouter une ligne
                                    </button>
                                  )}
                                  
                                  {/* Bouton de collapse */}
                                  <button
                                    onClick={() => setIsDeboursCollapsed(!isDeboursCollapsed)}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      cursor: 'pointer',
                                      padding: '4px',
                                      borderRadius: '4px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      transition: 'all 0.2s'
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.backgroundColor = '#f0f0f0';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.backgroundColor = 'none';
                                    }}
                                    title={isDeboursCollapsed ? "Déplier" : "Replier"}
                                  >
                                    <i 
                                      className={`fas fa-chevron-${isDeboursCollapsed ? 'down' : 'up'}`}
                                      style={{
                                        fontSize: '14px',
                                        color: '#0066cc',
                                        transition: 'transform 0.2s'
                                      }}
                                    ></i>
                                  </button>
                                </div>
                              </div>
                              
                              {/* Contenu collapsible */}
                              <div style={{
                                display: isDeboursCollapsed ? 'none' : 'block',
                                overflowX: 'auto'
                              }}>
                                <table style={{
                                  width: '100%',
                                  borderCollapse: 'collapse',
                                  fontSize: '11px'
                                }}>
                                  <thead>
                                    <tr style={{ background: '#f8f9fa', position: 'sticky', top: '0', zIndex: '3' }}>
                                      <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>DÉBOURS</th>
                                      <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>CATÉGORIE</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>UOM</th>
                                      <th colSpan={7} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>FICHE FINANCIÈRE</th>
                                      <th colSpan={6} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>CLOTURE</th>
                                      <th colSpan={2} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#fff3cd' }}>ECART</th>
                                      {isEditingTables && <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>Actions</th>}
                                    </tr>
                                    <tr style={{ background: '#f8f9fa', position: 'sticky', top: '28px', zIndex: '2' }}>
                                      <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', background: '#f8f9fa' }}>DÉBOURS</th>
                                      <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', background: '#f8f9fa' }}>CAT</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>UOM</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>TVA</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>Q</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>PA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>PV</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>TA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>TV</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>M</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_Q</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_PA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_PV</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_TA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_TV</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_M</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#fff3cd' }}>E_TA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#fff3cd' }}>E_TV</th>
                                      {isEditingTables && <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}></th>}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {getDeboursToDisplay().map((debours: any, index: number) => (
                                      <tr key={index}>
                                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <select
                                              value={debours.DÉBOURS || ''}
                                              onChange={(e) => {
                                                const selectedValue = e.target.value;
                                                const selectedLibelle = libelles.find(l => l.charge === selectedValue);
                                                
                                                // Mettre à jour d'abord DÉBOURS
                                                const updated = [...editableDebours];
                                                updated[index] = { ...updated[index], DÉBOURS: selectedValue };
                                                
                                                // Mettre à jour UOM si un libellé est trouvé
                                                if (selectedLibelle) {
                                                  updated[index] = { ...updated[index], UOM: selectedLibelle.uom };
                                                }
                                                
                                                setEditableDebours(updated);
                                              }}
                                              style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px' }}
                                            >
                                              <option value="">Sélectionner un débours</option>
                                              {getAvailableLibelles(index, true).map((libelle) => (
                                                <option key={libelle.id} value={libelle.charge}>
                                                  {libelle.charge}
                                                </option>
                                              ))}
                                            </select>
                                          ) : (
                                            typeof debours.DÉBOURS === 'object' ? JSON.stringify(debours.DÉBOURS) : (debours.DÉBOURS || '')
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <select
                                              value={debours.CATÉGORIE || ''}
                                              onChange={(e) => updateDeboursField(index, 'CATÉGORIE', e.target.value)}
                                              style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px' }}
                                            >
                                              <option value="">Sélectionner une catégorie</option>
                                              {categories.map((categorie) => (
                                                <option key={categorie.id} value={categorie.categorie}>
                                                  {categorie.categorie}
                                                </option>
                                              ))}
                                            </select>
                                          ) : (
                                            typeof debours.CATÉGORIE === 'object' ? JSON.stringify(debours.CATÉGORIE) : (debours.CATÉGORIE || '')
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <select
                                              value={debours.UOM || ''}
                                              onChange={(e) => updateDeboursField(index, 'UOM', e.target.value)}
                                              style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center' }}
                                            >
                                              <option value="">Sélectionner UOM</option>
                                              {uoms.map((uom) => (
                                                <option key={uom.id} value={uom.uom}>
                                                  {uom.uom}
                                                </option>
                                              ))}
                                            </select>
                                          ) : (
                                            typeof debours.UOM === 'object' ? JSON.stringify(debours.UOM) : (debours.UOM || '')
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="checkbox"
                                              checked={debours.TVA || false}
                                              onChange={(e) => updateDeboursField(index, 'TVA', e.target.checked)}
                                              style={{ transform: 'scale(1.2)' }}
                                            />
                                          ) : (
                                            debours.TVA ? '✓' : ''
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={debours.QTÉ || 0}
                                              onChange={(e) => updateDeboursField(index, 'QTÉ', parseFloat(e.target.value) || 0)}
                                              style={{ width: '60px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            debours.QTÉ
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={debours.PU_ACHAT || 0}
                                              onChange={(e) => updateDeboursField(index, 'PU_ACHAT', parseFloat(e.target.value) || 0)}
                                              style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            formatNumber(debours.PU_ACHAT || 0)
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={debours.PU_VENTE || 0}
                                              onChange={(e) => updateDeboursField(index, 'PU_VENTE', parseFloat(e.target.value) || 0)}
                                              style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            formatNumber(debours.PU_VENTE || 0)
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px' }}>
                                          {formatNumber(debours.TTC_ACHAT || 0)}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', width: '70px' }}>
                                          {formatNumber(debours.TTC_VENTE || 0)}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                                          {formatNumber((debours.TTC_VENTE || 0) - (debours.TTC_ACHAT || 0))}
                                        </td>
                                        {/* Colonnes de clôture */}
                                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={debours.C_QTÉ || 0}
                                              onChange={(e) => updateDeboursField(index, 'C_QTÉ', parseFloat(e.target.value) || 0)}
                                              style={{ width: '60px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            debours.C_QTÉ || 0
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={debours.C_PU_ACHAT || 0}
                                              onChange={(e) => updateDeboursField(index, 'C_PU_ACHAT', parseFloat(e.target.value) || 0)}
                                              style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            formatNumber(debours.C_PU_ACHAT || 0)
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={debours.C_PU_VENTE || 0}
                                              onChange={(e) => updateDeboursField(index, 'C_PU_VENTE', parseFloat(e.target.value) || 0)}
                                              style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            formatNumber(debours.C_PU_VENTE || 0)
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef', width: '70px' }}>
                                          {formatNumber(debours.C_TTC_ACHAT || 0)}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef', width: '70px' }}>
                                          {formatNumber(debours.C_TTC_VENTE || 0)}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#f8f9fa' }}>
                                          {formatNumber((debours.C_TTC_VENTE || 0) - (debours.C_TTC_ACHAT || 0))}
                                        </td>
                                        {/* Colonnes d'écart */}
                                        <td 
                                          style={{ 
                                            padding: '6px', 
                                            textAlign: 'right', 
                                            border: '1px solid #dee2e6', 
                                            fontWeight: 'normal', 
                                            background: '#fff3cd',
                                            color: (debours.TTC_ACHAT || 0) - (debours.C_TTC_ACHAT || 0) >= 0 ? '#155724' : '#721c24',
                                            cursor: 'pointer'
                                          }}
                                          title={(debours.TTC_ACHAT || 0) - (debours.C_TTC_ACHAT || 0) >= 0 ? '✅ Économie réalisée : Coût prévu inférieur au coût de clôture' : '❌ Dépassement : Coût prévu supérieur au coût de clôture'}
                                        >
                                          {formatNumber((debours.TTC_ACHAT || 0) - (debours.C_TTC_ACHAT || 0))}
                                        </td>
                                        <td 
                                          style={{ 
                                            padding: '6px', 
                                            textAlign: 'right', 
                                            border: '1px solid #dee2e6', 
                                            fontWeight: 'normal', 
                                            background: '#fff3cd',
                                            color: (debours.C_TTC_VENTE || 0) - (debours.TTC_VENTE || 0) >= 0 ? '#155724' : '#721c24',
                                            cursor: 'pointer'
                                          }}
                                          title={(debours.C_TTC_VENTE || 0) - (debours.TTC_VENTE || 0) >= 0 ? '✅ Économie réalisée : Prix de clôture inférieur au prix prévu' : '❌ Dépassement : Prix de clôture supérieur au prix prévu'}
                                        >
                                          {formatNumber((debours.C_TTC_VENTE || 0) - (debours.TTC_VENTE || 0))}
                                        </td>
                                        {isEditingTables && (
                                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                            <button
                                              onClick={() => deleteDeboursRow(index)}
                                              style={{
                                                padding: '4px 8px',
                                                fontSize: '12px',
                                                backgroundColor: 'transparent',
                                                color: '#dc3545',
                                                border: 'none',
                                                borderRadius: '3px',
                                                cursor: 'pointer',
                                                transition: 'background-color 0.2s'
                                              }}
                                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8d7da'}
                                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                              title="Supprimer cette ligne"
                                            >
                                              <i className="fas fa-trash"></i>
                                            </button>
                                          </td>
                                        )}
                                      </tr>
                                    ))}
                                  </tbody>
                                  <tfoot>
                                    <tr style={{ background: '#f8f9fa', fontWeight: 'normal', position: 'sticky', bottom: '0' }}>
                                      <td colSpan={6} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>SOUS-TOTAL DÉBOURS</td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                                        {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.TTC_ACHAT || 0), 0))}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                                        {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.TTC_VENTE || 0), 0))}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'normal', width: '60px', background: '#d1ecf1' }}>
                                        {getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.TVA ? 1 : 0), 0)}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                                        {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + ((debours.TTC_VENTE || 0) - (debours.TTC_ACHAT || 0)), 0))}
                                      </td>
                                      {/* Totaux colonnes de clôture */}
                                      <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}></td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}></td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}></td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}>
                                        {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0))}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}>
                                        {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0))}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}>
                                        {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + ((debours.C_TTC_VENTE || 0) - (debours.C_TTC_ACHAT || 0)), 0))}
                                      </td>
                                      {/* Totaux colonnes d'écart */}
                                      <td 
                                        style={{ 
                                          padding: '6px', 
                                          textAlign: 'right', 
                                          border: '1px solid #dee2e6', 
                                          fontWeight: 'normal', 
                                          background: '#fff3cd',
                                          color: getDeboursToDisplay().reduce((sum: number, debours: any) => sum + ((debours.TTC_ACHAT || 0) - (debours.C_TTC_ACHAT || 0)), 0) >= 0 ? '#155724' : '#721c24',
                                          cursor: 'pointer'
                                        }}
                                        title={getDeboursToDisplay().reduce((sum: number, debours: any) => sum + ((debours.TTC_ACHAT || 0) - (debours.C_TTC_ACHAT || 0)), 0) >= 0 ? '✅ Économie totale réalisée sur les achats' : '❌ Dépassement total sur les achats'}
                                      >
                                        {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + ((debours.TTC_ACHAT || 0) - (debours.C_TTC_ACHAT || 0)), 0))}
                                      </td>
                                      <td 
                                        style={{ 
                                          padding: '6px', 
                                          textAlign: 'right', 
                                          border: '1px solid #dee2e6', 
                                          fontWeight: 'normal', 
                                          background: '#fff3cd',
                                          color: getDeboursToDisplay().reduce((sum: number, debours: any) => sum + ((debours.C_TTC_VENTE || 0) - (debours.TTC_VENTE || 0)), 0) >= 0 ? '#155724' : '#721c24',
                                          cursor: 'pointer'
                                        }}
                                        title={getDeboursToDisplay().reduce((sum: number, debours: any) => sum + ((debours.C_TTC_VENTE || 0) - (debours.TTC_VENTE || 0)), 0) >= 0 ? '✅ Économie totale réalisée sur les ventes' : '❌ Dépassement total sur les ventes'}
                                      >
                                        {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + ((debours.C_TTC_VENTE || 0) - (debours.TTC_VENTE || 0)), 0))}
                                      </td>
                                      {isEditingTables && <td style={{ padding: '6px', border: '1px solid #dee2e6' }}></td>}
                                    </tr>
                                  </tfoot>
                                </table>
                              </div>
                            </div>
                            <div style={{
                              background: 'white',
                              borderRadius: '8px',
                              padding: '20px',
                              border: '1px solid #e9ecef',
                              maxHeight: '250px',
                              overflowY: 'auto'
                            }}>
                              {/* En-tête avec boutons de collapse et ajout */}
                              <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '16px',
                                fontWeight: 'normal',
                                color: '#8b0000',
                                borderBottom: '2px solid #8b0000',
                                paddingBottom: '8px',
                                marginBottom: '16px',
                                position: 'sticky',
                                top: '0',
                                background: 'white',
                                zIndex: '1'
                              }}>
                                <span>Prestations</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  {/* Bouton Ajouter une ligne */}
                                  {isEditingTables && (
                                    <button
                                      onClick={addPrestationRow}
                                      style={{
                                        padding: '6px 12px',
                                        fontSize: '11px',
                                        backgroundColor: '#28a745',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.backgroundColor = '#218838';
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.backgroundColor = '#28a745';
                                      }}
                                      title="Ajouter une ligne de prestation"
                                    >
                                      <i className="fas fa-plus" style={{ marginRight: '4px' }}></i>
                                      Ajouter une ligne
                                    </button>
                                  )}
                                  
                                  {/* Bouton de collapse */}
                                  <button
                                    onClick={() => setIsPrestationsCollapsed(!isPrestationsCollapsed)}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      cursor: 'pointer',
                                      padding: '4px',
                                      borderRadius: '4px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      transition: 'all 0.2s'
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.backgroundColor = '#f0f0f0';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.backgroundColor = 'none';
                                    }}
                                    title={isPrestationsCollapsed ? "Déplier" : "Replier"}
                                  >
                                    <i 
                                      className={`fas fa-chevron-${isPrestationsCollapsed ? 'down' : 'up'}`}
                                      style={{
                                        fontSize: '14px',
                                        color: '#8b0000',
                                        transition: 'transform 0.2s'
                                      }}
                                    ></i>
                                  </button>
                                </div>
                              </div>
                              
                              {/* Contenu collapsible */}
                              <div style={{
                                display: isPrestationsCollapsed ? 'none' : 'block',
                                overflowX: 'auto'
                              }}>
                                <table style={{
                                  width: '100%',
                                  borderCollapse: 'collapse',
                                  fontSize: '11px'
                                }}>
                                  <thead>
                                    <tr style={{ background: '#f8f9fa', position: 'sticky', top: '0', zIndex: '3' }}>
                                      <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>PRESTATION</th>
                                      <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>CATÉGORIE</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>UOM</th>
                                      <th colSpan={7} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>FICHE FINANCIÈRE</th>
                                      <th colSpan={6} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>CLOTURE</th>
                                      <th colSpan={2} style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#fff3cd' }}>ECART</th>
                                      {isEditingTables && <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>Actions</th>}
                                    </tr>
                                    <tr style={{ background: '#f8f9fa', position: 'sticky', top: '28px', zIndex: '2' }}>
                                      <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', background: '#f8f9fa' }}>PRESTATION</th>
                                      <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', background: '#f8f9fa' }}>CAT</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>UOM</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}>TVA</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>Q</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>PA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>PV</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>TA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>TV</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>M</th>
                                      <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_Q</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_PA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_PV</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_TA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_TV</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>C_M</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#fff3cd' }}>E_TA</th>
                                      <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#fff3cd' }}>E_TV</th>
                                      {isEditingTables && <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#f8f9fa' }}></th>}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {getPrestationsToDisplay().map((prestation: any, index: number) => (
                                      <tr key={index}>
                                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <select
                                              value={prestation.PRESTATION || ''}
                                              onChange={(e) => {
                                                const selectedLibelle = prestations.find(l => l.charge === e.target.value);
                                                updatePrestationField(index, 'PRESTATION', e.target.value);
                                                if (selectedLibelle) {
                                                  updatePrestationField(index, 'UOM', selectedLibelle.uom);
                                                }
                                              }}
                                              style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px' }}
                                            >
                                              <option value="">Sélectionner une prestation</option>
                                              {getAvailableLibelles(index, false).map((libelle) => (
                                                <option key={libelle.id} value={libelle.charge}>
                                                  {libelle.charge}
                                                </option>
                                              ))}
                                            </select>
                                          ) : (
                                            typeof prestation.PRESTATION === 'object' ? JSON.stringify(prestation.PRESTATION) : (prestation.PRESTATION || '')
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <select
                                              value={prestation.CATÉGORIE || ''}
                                              onChange={(e) => updatePrestationField(index, 'CATÉGORIE', e.target.value)}
                                              style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px' }}
                                            >
                                              <option value="">Sélectionner une catégorie</option>
                                              {categories.map((categorie) => (
                                                <option key={categorie.id} value={categorie.categorie}>
                                                  {categorie.categorie}
                                                </option>
                                              ))}
                                            </select>
                                          ) : (
                                            typeof prestation.CATÉGORIE === 'object' ? JSON.stringify(prestation.CATÉGORIE) : (prestation.CATÉGORIE || '')
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                          {isEditingTables ? (
                                            <select
                                              value={prestation.UOM || ''}
                                              onChange={(e) => updatePrestationField(index, 'UOM', e.target.value)}
                                              style={{ width: '100%', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center' }}
                                            >
                                              <option value="">Sélectionner UOM</option>
                                              {uoms.map((uom) => (
                                                <option key={uom.id} value={uom.uom}>
                                                  {uom.uom}
                                                </option>
                                              ))}
                                            </select>
                                          ) : (
                                            typeof prestation.UOM === 'object' ? JSON.stringify(prestation.UOM) : (prestation.UOM || '')
                                          )}
                                        </td>
                                        {/* Colonne TVA */}
                                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="checkbox"
                                              checked={prestation.TVA || false}
                                              onChange={(e) => updatePrestationField(index, 'TVA', e.target.checked)}
                                              style={{ transform: 'scale(1.2)' }}
                                            />
                                          ) : (
                                            prestation.TVA ? 'Oui' : 'Non'
                                          )}
                                        </td>
                                        {/* Colonne QTÉ */}
                                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#d1ecf1' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={prestation.QTÉ || 0}
                                              onChange={(e) => updatePrestationField(index, 'QTÉ', parseFloat(e.target.value) || 0)}
                                              style={{ width: '60px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            prestation.QTÉ
                                          )}
                                        </td>
                                        {/* Colonne PU_ACHAT */}
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={prestation.PU_ACHAT || 0}
                                              onChange={(e) => updatePrestationField(index, 'PU_ACHAT', parseFloat(e.target.value) || 0)}
                                              style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            formatNumber(prestation.PU_ACHAT || 0)
                                          )}
                                        </td>
                                        {/* Colonne PU_VENTE */}
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#d1ecf1' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={prestation.PU_VENTE || 0}
                                              onChange={(e) => updatePrestationField(index, 'PU_VENTE', parseFloat(e.target.value) || 0)}
                                              style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            formatNumber(prestation.PU_VENTE || 0)
                                          )}
                                        </td>
                                        {/* Colonne TTC_ACHAT */}
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#d1ecf1', width: '70px' }}>
                                          {formatNumber(prestation.TTC_ACHAT || 0)}
                                        </td>
                                        {/* Colonne TTC_VENTE */}
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#d1ecf1', width: '70px' }}>
                                          {formatNumber(prestation.TTC_VENTE || 0)}
                                        </td>
                                        {/* Colonne MARGE */}
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#d1ecf1' }}>
                                          {formatNumber((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0))}
                                        </td>
                                        {/* Colonnes de clôture */}
                                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', background: '#e9ecef' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={prestation.C_QTÉ || 0}
                                              onChange={(e) => updatePrestationField(index, 'C_QTÉ', parseFloat(e.target.value) || 0)}
                                              style={{ width: '60px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'center', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            prestation.C_QTÉ
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={prestation.C_PU_ACHAT || 0}
                                              onChange={(e) => updatePrestationField(index, 'C_PU_ACHAT', parseFloat(e.target.value) || 0)}
                                              style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            formatNumber(prestation.C_PU_ACHAT || 0)
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', background: '#e9ecef' }}>
                                          {isEditingTables ? (
                                            <input
                                              type="number"
                                              value={prestation.C_PU_VENTE || 0}
                                              onChange={(e) => updatePrestationField(index, 'C_PU_VENTE', parseFloat(e.target.value) || 0)}
                                              style={{ width: '80px', border: 'none', padding: '2px', fontSize: '11px', textAlign: 'right', background: '#f8f9fa', whiteSpace: 'nowrap' }}
                                            />
                                          ) : (
                                            formatNumber(prestation.C_PU_VENTE || 0)
                                          )}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef', width: '70px' }}>
                                          {formatNumber(prestation.C_TTC_ACHAT || 0)}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef', width: '70px' }}>
                                          {formatNumber(prestation.C_TTC_VENTE || 0)}
                                        </td>
                                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}>
                                          {formatNumber((prestation.C_TTC_VENTE || 0) - (prestation.C_TTC_ACHAT || 0))}
                                        </td>
                                        {/* Colonnes d'écart */}
                                        <td 
                                          style={{ 
                                            padding: '6px', 
                                            textAlign: 'right', 
                                            border: '1px solid #dee2e6', 
                                            fontWeight: 'normal', 
                                            background: '#fff3cd',
                                            color: (prestation.TTC_ACHAT || 0) - (prestation.C_TTC_ACHAT || 0) >= 0 ? '#155724' : '#721c24',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          {formatNumber((prestation.TTC_ACHAT || 0) - (prestation.C_TTC_ACHAT || 0))}
                                        </td>
                                        <td 
                                          style={{ 
                                            padding: '6px', 
                                            textAlign: 'right', 
                                            border: '1px solid #dee2e6', 
                                            fontWeight: 'normal', 
                                            background: '#fff3cd',
                                            color: (prestation.C_TTC_VENTE || 0) - (prestation.TTC_VENTE || 0) >= 0 ? '#155724' : '#721c24',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          {formatNumber((prestation.C_TTC_VENTE || 0) - (prestation.TTC_VENTE || 0))}
                                        </td>
                                        {isEditingTables && (
                                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                                            <button
                                              onClick={() => deletePrestationRow(index)}
                                              style={{
                                                padding: '4px 8px',
                                                fontSize: '12px',
                                                backgroundColor: 'transparent',
                                                color: '#dc3545',
                                                border: '1px solid #dc3545',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                transition: 'background-color 0.2s'
                                              }}
                                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8d7da'}
                                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                              title="Supprimer cette ligne"
                                            >
                                              <i className="fas fa-trash"></i>
                                            </button>
                                          </td>
                                        )}
                                      </tr>
                                    ))}
                                  </tbody>
                                  <tfoot>
                                    <tr style={{ background: '#f8f9fa', fontWeight: 'normal', position: 'sticky', bottom: '0' }}>
                                      <td colSpan={7} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>SOUS-TOTAL PRESTATIONS</td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#d1ecf1' }}>
                                        {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.TTC_ACHAT || 0), 0))}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#d1ecf1' }}>
                                        {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.TTC_VENTE || 0), 0))}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#d1ecf1' }}>
                                        {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + ((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0)), 0))}
                                      </td>
                                      {/* Totaux colonnes de clôture */}
                                      <td colSpan={3}  style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}></td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}>
                                        {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_ACHAT || 0), 0))}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}>
                                        {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0))}
                                      </td>
                                      <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'normal', background: '#e9ecef' }}>
                                        {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + ((prestation.C_TTC_VENTE || 0) - (prestation.C_TTC_ACHAT || 0)), 0))}
                                      </td>
                                      {/* Totaux colonnes d'écart */}
                                      <td 
                                        style={{ 
                                          padding: '6px', 
                                          textAlign: 'right', 
                                          border: '1px solid #dee2e6', 
                                          fontWeight: 'normal', 
                                          background: '#fff3cd',
                                          color: getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + ((prestation.TTC_ACHAT || 0) - (prestation.C_TTC_ACHAT || 0)), 0) >= 0 ? '#155724' : '#721c24',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + ((prestation.TTC_ACHAT || 0) - (prestation.C_TTC_ACHAT || 0)), 0))}
                                      </td>
                                      <td 
                                        style={{ 
                                          padding: '6px', 
                                          textAlign: 'right', 
                                          border: '1px solid #dee2e6', 
                                          fontWeight: 'normal', 
                                          background: '#fff3cd',
                                          color: getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + ((prestation.C_TTC_VENTE || 0) - (prestation.TTC_VENTE || 0)), 0) >= 0 ? '#155724' : '#721c24',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + ((prestation.C_TTC_VENTE || 0) - (prestation.TTC_VENTE || 0)), 0))}
                                      </td>
                                      {isEditingTables && <td style={{ padding: '6px', border: '1px solid #dee2e6' }}></td>}
                                    </tr>
                                  </tfoot>
                                </table>
                              </div>
                            </div>
                            <div style={{
                              background: 'white',
                              borderRadius: '8px',
                              padding: '20px',
                              border: '1px solid #e9ecef'
                            }}>
                              <div style={{
                                fontSize: '16px',
                                fontWeight: 'normal',
                                color: '#8b0000',
                                borderBottom: '2px solid #8b0000',
                                paddingBottom: '8px',
                                marginBottom: '16px'
                              }}>
                                Récapitulatif
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0px' }}>
                                {/* Première ligne */}
                                <div style={{
                                  background: '#ffffff',
                                  padding: '16px',
                                  borderRadius: '0px',
                                  textAlign: 'center',
                                  border: '1px solid #dee2e6',
                                  transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)'
                                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(33, 150, 243, 0.2)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <div style={{ fontSize: '12px', color: '#1976d2', marginBottom: '5px', fontWeight: '500' }}>
                                    TOTAL DÉBOURS ACHAT
                                  </div>
                                  <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#1565c0' }}>
                                    {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0))}
                                  </div>
                                </div>
                                
                                <div style={{
                                  background: '#ffffff',
                                  padding: '16px',
                                  borderRadius: '0px',
                                  textAlign: 'center',
                                  border: '1px solid #dee2e6',
                                  transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)'
                                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(156, 39, 176, 0.2)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <div style={{ fontSize: '12px', color: '#7b1fa2', marginBottom: '5px', fontWeight: '500' }}>
                                    TOTAL DÉBOURS VENTE
                                  </div>
                                  <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#6a1b9a' }}>
                                    {formatNumber(getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0))}
                                  </div>
                                </div>
                                
                                <div style={{
                                  background: '#ffffff',
                                  padding: '16px',
                                  borderRadius: '0px',
                                  textAlign: 'center',
                                  border: '1px solid #dee2e6',
                                  transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)'
                                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(76, 175, 80, 0.2)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <div style={{ fontSize: '12px', color: '#388e3c', marginBottom: '5px', fontWeight: '500' }}>
                                    MARGE DÉBOURS
                                  </div>
                                  <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#2e7d32' }}>
                                    {formatNumber(
                                      getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0) -
                                      getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0)
                                    )}
                                  </div>
                                </div>
                                
                                <div style={{
                                  background: '#ffffff',
                                  padding: '16px',
                                  borderRadius: '0px',
                                  textAlign: 'center',
                                  border: '1px solid #dee2e6',
                                  transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)'
                                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(255, 152, 0, 0.2)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <div style={{ fontSize: '12px', color: '#f57c00', marginBottom: '5px', fontWeight: '500' }}>
                                    PRESTATIONS
                                  </div>
                                  <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#ef6c00' }}>
                                    {formatNumber(getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0))}
                                  </div>
                                </div>

                                {/* Deuxième ligne */}
                                <div style={{
                                  background: '#ffffff',
                                  padding: '16px',
                                  borderRadius: '0px',
                                  textAlign: 'center',
                                  border: '1px solid #dee2e6',
                                  transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)'
                                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(233, 30, 99, 0.2)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <div style={{ fontSize: '12px', color: '#c2185b', marginBottom: '5px', fontWeight: '500' }}>
                                    TOTAL TVA
                                  </div>
                                  <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#ad1457' }}>
                                    {formatNumber(
                                      getDeboursToDisplay().reduce((sum: number, debours: any) => {
                                        if (debours.TVA === true) {
                                          return sum + (debours.C_TTC_VENTE || 0) * 0.16;
                                        }
                                        return sum;
                                      }, 0) +
                                      getPrestationsToDisplay().reduce((sum: number, prestation: any) => {
                                        if (prestation.TVA === true) {
                                          return sum + (prestation.C_TTC_VENTE || 0) * 0.16;
                                        }
                                        return sum;
                                      }, 0)
                                    )}
                                  </div>
                                </div>
                                
                                <div style={{
                                  background: '#ffffff',
                                  padding: '16px',
                                  borderRadius: '0px',
                                  textAlign: 'center',
                                  border: '1px solid #dee2e6',
                                  transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)'
                                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 150, 136, 0.2)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <div style={{ fontSize: '12px', color: '#00796b', marginBottom: '5px', fontWeight: '500' }}>
                                    MARGE GLOBALE
                                  </div>
                                  <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#00695c' }}>
                                    {formatNumber(
                                      (getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0) -
                                       getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0)) +
                                      getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0)
                                    )}
                                  </div>
                                </div>
                                
                                <div style={{
                                  background: '#ffffff',
                                  padding: '16px',
                                  borderRadius: '0px',
                                  textAlign: 'center',
                                  border: '1px solid #dee2e6',
                                  transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)'
                                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(156, 39, 176, 0.2)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <div style={{ fontSize: '12px', color: '#7b1fa2', marginBottom: '5px', fontWeight: '500' }}>
                                    % MARGE
                                  </div>
                                  <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#6a1b9a' }}>
                                    {(() => {
                                      const totalAchat = getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0);
                                      const totalMarge = (getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_VENTE || 0), 0) -
                                                       getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0)) +
                                                      getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0);
                                      return totalAchat > 0 ? `${(totalMarge / totalAchat * 100).toFixed(1)}%` : '0.0%';
                                    })()}
                                  </div>
                                </div>
                                
                                <div style={{
                                  background: '#ffffff',
                                  padding: '16px',
                                  borderRadius: '0px',
                                  textAlign: 'center',
                                  border: '1px solid #dee2e6',
                                  transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)'
                                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(63, 81, 181, 0.2)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <div style={{ fontSize: '12px', color: '#3f51b5', marginBottom: '5px', fontWeight: '500' }}>
                                    TOTAL À FACTURER
                                  </div>
                                  <div style={{ fontSize: '18px', fontWeight: 'normal', color: '#303f9f' }}>
                                    {formatNumber(
                                      getDeboursToDisplay().reduce((sum: number, debours: any) => sum + (debours.C_TTC_ACHAT || 0), 0) +
                                      getPrestationsToDisplay().reduce((sum: number, prestation: any) => sum + (prestation.C_TTC_VENTE || 0), 0)
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Bouton Confirmer la cloture */}
                          {!clotureData?.date_cloture && (
                          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                            <button
                              style={{
                                background: isEditingTables ? '#6c757d' : 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                                color: 'white',
                                border: 'none',
                                padding: '12px 30px',
                                borderRadius: '8px',
                                fontSize: '16px',
                                fontWeight: 'normal',
                                cursor: isEditingTables ? 'not-allowed' : 'pointer',
                                boxShadow: isEditingTables ? 'none' : '0 4px 15px rgba(40, 167, 69, 0.3)',
                                transition: 'all 0.3s ease',
                                textTransform: 'uppercase',
                                letterSpacing: '1px',
                                opacity: isEditingTables ? 0.6 : 1
                              }}
                              onMouseEnter={(e) => {
                                if (!isEditingTables) {
                                  e.currentTarget.style.transform = 'translateY(-2px)';
                                  e.currentTarget.style.boxShadow = '0 6px 20px rgba(40, 167, 69, 0.4)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!isEditingTables) {
                                  e.currentTarget.style.transform = 'translateY(0)';
                                  e.currentTarget.style.boxShadow = '0 4px 15px rgba(40, 167, 69, 0.3)';
                                }
                              }}
                              onClick={() => {
                                if (!isEditingTables) {
                                  setShowClotureConfirmModal(true);
                                }
                              }}
                              title={isEditingTables ? 'Veuillez sauvegarder les modifications avant de confirmer la clôture' : 'Confirmer la clôture'}
                            >
                              Confirmer la cloture
                            </button>
                          </div>
                          )}

                          {/* Formulaire de clôture affiché quand date_cloture existe OU en mode édition */}
                          {(clotureData?.date_cloture || isEditingCloture) && (
                            <div style={{
                              background: 'white',
                              borderRadius: '8px',
                              padding: '20px',
                              border: '1px solid #e9ecef',
                              marginTop: '20px'
                            }}>
                              <div style={{
                                fontSize: '16px',
                                fontWeight: 'normal',
                                color: '#8b0000',
                                borderBottom: '2px solid #8b0000',
                                paddingBottom: '8px',
                                marginBottom: '20px'
                              }}>
                                Informations de Clôture
                              </div>
                              
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                {/* Date de clôture */}
                                <div>
                                  <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                                    Date de clôture
                                  </label>
                                  {isEditingCloture ? (
                                    <input
                                      type="date"
                                      value={clotureForm.date_cloture || clotureData?.date_cloture || ''}
                                      onChange={(e) => setClotureForm({...clotureForm, date_cloture: e.target.value})}
                                      style={{
                                        padding: '8px 12px',
                                        border: '1px solid #ced4da',
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        width: '100%',
                                        boxSizing: 'border-box'
                                      }}
                                    />
                                  ) : (
                                    <input
                                      type="date"
                                      value={clotureData.date_cloture || ''}
                                      disabled
                                      style={{
                                        padding: '8px 12px',
                                        border: '1px solid #ced4da',
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        backgroundColor: '#f8f9fa',
                                        color: '#6c757d'
                                      }}
                                    />
                                  )}
                                </div>

                                {/* Statut de clôture */}
                                <div>
                                  <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                                    Statut de clôture
                                  </label>
                                  {isEditingCloture ? (
                                    <select
                                      value={clotureForm.statut_cloture || clotureData?.statut_cloture || ''}
                                      onChange={(e) => setClotureForm({...clotureForm, statut_cloture: e.target.value})}
                                      style={{
                                        padding: '8px 12px',
                                        border: '1px solid #ced4da',
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        width: '100%',
                                        boxSizing: 'border-box'
                                      }}
                                    >
                                      <option value="">Sélectionner un statut</option>
                                      <option value="Clôture Partielle">Clôture Partielle</option>
                                      <option value="Clôture Définitive">Clôture Définitive</option>
                                    </select>
                                  ) : (
                                    <input
                                      type="text"
                                      value={clotureData.statut_cloture || ''}
                                      disabled
                                      style={{
                                        padding: '8px 12px',
                                        border: '1px solid #ced4da',
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        backgroundColor: '#f8f9fa',
                                        color: '#6c757d'
                                      }}
                                    />
                                  )}
                                </div>

                                {/* Notes de clôture */}
                                <div>
                                  <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                                    Notes de clôture
                                  </label>
                                  {isEditingCloture ? (
                                    <textarea
                                      value={clotureForm.notes_cloture || clotureData?.notes_cloture || ''}
                                      onChange={(e) => setClotureForm({...clotureForm, notes_cloture: e.target.value})}
                                      rows={4}
                                      style={{
                                        padding: '8px 12px',
                                        border: '1px solid #ced4da',
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        resize: 'vertical',
                                        width: '100%',
                                        boxSizing: 'border-box'
                                      }}
                                    />
                                  ) : (
                                    <textarea
                                      value={clotureData.notes_cloture || ''}
                                      disabled
                                      rows={3}
                                      style={{
                                        padding: '8px 12px',
                                        border: '1px solid #ced4da',
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        backgroundColor: '#f8f9fa',
                                        color: '#6c757d',
                                        resize: 'vertical',
                                        width: '100%'
                                      }}
                                    />
                                  )}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Modal de formulaire de clôture */}
      {showClotureForm && (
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
            background: 'white',
            borderRadius: '8px',
            padding: '20px',
            border: '1px solid #e9ecef',
            maxWidth: '500px',
            width: '90%',
            maxHeight: '80vh',
            overflowY: 'auto'
          }}>
            <div style={{
              fontSize: '16px',
              fontWeight: 'normal',
              color: '#8b0000',
              borderBottom: '2px solid #8b0000',
              paddingBottom: '8px',
              marginBottom: '20px'
            }}>
              Formulaire de Clôture
            </div>
                            
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                              {/* Date de clôture */}
                              <div>
                                <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                                  Date de clôture
                                </label>
                                <input
                                  type="date"
                                  value={clotureForm.date_cloture}
                                  onChange={(e) => setClotureForm({...clotureForm, date_cloture: e.target.value})}
                                  style={{
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    width: '100%',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>

                              {/* Statut de clôture */}
                              <div>
                                <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                                  Statut de clôture
                                </label>
                                <select
                                  value={clotureForm.statut_cloture}
                                  onChange={(e) => setClotureForm({...clotureForm, statut_cloture: e.target.value})}
                                  style={{
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    width: '100%',
                                    boxSizing: 'border-box'
                                  }}
                                >
                                  <option value="">Sélectionner un statut</option>
                                  <option value="Clôture Partielle">Clôture Partielle</option>
                                  <option value="Clôture Définitive">Clôture Définitive</option>
                                </select>
                              </div>

                              {/* Notes de clôture */}
                              <div>
                                <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                                  Notes de clôture
                                </label>
                                <textarea
                                  value={clotureForm.notes_cloture}
                                  onChange={(e) => setClotureForm({...clotureForm, notes_cloture: e.target.value})}
                                  rows={4}
                                  style={{
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    resize: 'vertical'
                                  }}
                                  placeholder="Ajouter des notes sur la clôture..."
                                />
                              </div>

                              {/* Boutons d'action */}
                              <div style={{ display: 'flex', gap: '8px', marginTop: '20px' }}>
                                <button
                                  style={{
                                    flex: 1,
                                    padding: '10px 16px',
                                    border: '1px solid #6c757d',
                                    borderRadius: '4px',
                                    backgroundColor: '#f8f9fa',
                                    color: '#6c757d',
                                    fontSize: '14px',
                                    fontWeight: '500',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s ease'
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = '#e9ecef'
                                    e.currentTarget.style.borderColor = '#5a6268'
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = '#f8f9fa'
                                    e.currentTarget.style.borderColor = '#6c757d'
                                  }}
                                  onClick={() => {
                                    setClotureForm({ date_cloture: '', statut_cloture: '', notes_cloture: '' });
                                    setShowClotureForm(false);
                                  }}
                                >
                                  Annuler
                                </button>
                                <button
                                  style={{
                                    flex: 1,
                                    padding: '10px 16px',
                                    border: '1px solid #8b0000',
                                    borderRadius: '4px',
                                    backgroundColor: '#8b0000',
                                    color: 'white',
                                    fontSize: '14px',
                                    fontWeight: '500',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s ease'
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = '#9b2b2b'
                                    e.currentTarget.style.borderColor = '#9b2b2b'
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = '#8b0000'
                                    e.currentTarget.style.borderColor = '#8b0000'
                                  }}
                                  onClick={async () => {
                                    // Logique d'enregistrement dans la table cloture
                                    try {
                                      // Activer le spinner
                                      setIsSavingCloture(true);
                                      
                                      // Préparer les données pour la table cloture (uniquement les colonnes existantes)
                                      const clotureDataToSave = {
                                        numero_dossier: dossierNumber,
                                        date_cloture: clotureForm.date_cloture,
                                        statut_cloture: clotureForm.statut_cloture,
                                        notes_cloture: clotureForm.notes_cloture
                                      };

                                      console.log('Sauvegarde dans la table cloture:', clotureDataToSave);
                                      
                                      // Vérifier si le dossier existe déjà dans la table cloture
                                      const { data: existingCloture, error: fetchError } = await supabase
                                        .from('cloture')
                                        .select('id')
                                        .eq('numero_dossier', dossierNumber)
                                        .single();
                                      
                                      let clotureResult;
                                      let clotureError;
                                      
                                      if (fetchError && fetchError.code !== 'PGRST116') {
                                        // Erreur réelle lors de la recherche
                                        throw fetchError;
                                      }
                                      
                                      if (existingCloture) {
                                        // Le dossier existe, faire une mise à jour
                                        const { data, error } = await supabase
                                          .from('cloture')
                                          .update(clotureDataToSave)
                                          .eq('id', existingCloture.id)
                                          .select();
                                        
                                        clotureResult = data;
                                        clotureError = error;
                                        console.log('Mise à jour de la clôture existante:', existingCloture.id);
                                      } else {
                                        // Le dossier n'existe pas, faire une insertion
                                        const { data, error } = await supabase
                                          .from('cloture')
                                          .insert([clotureDataToSave])
                                          .select();
                                        
                                        clotureResult = data;
                                        clotureError = error;
                                        console.log('Insertion d\'une nouvelle clôture');
                                      }
                                      
                                      if (clotureError) {
                                        throw clotureError;
                                      }
                                      
                                      console.log('Opération de clôture réussie:', clotureResult);
                                      
                                      // Mettre à jour le statut du dossier dans la table principale
                                      const { data: dossierResult, error: dossierError } = await supabase
                                        .from('dossier')
                                        .update({ 
                                          statut: 'Clôturé',
                                          date_cloture: clotureForm.date_cloture
                                        })
                                        .eq('numero_dossier', dossierNumber)
                                        .select();
                                      
                                      if (dossierError) {
                                        console.warn('Erreur lors de la mise à jour du statut du dossier:', dossierError);
                                        // Continue même si la mise à jour du statut échoue
                                      } else {
                                        console.log('Statut du dossier mis à jour:', dossierResult);
                                      }
                                      
                                      // Mettre à jour l'état clotureData avec les nouvelles informations
                                      setClotureData({
                                        ...clotureData,
                                        ...clotureDataToSave
                                      });
                                      
                                      // Mettre à jour la progression à 100%
                                      setClotureProgress(100);
                                      
                                      // Fermer le modal du formulaire
                                      setShowClotureForm(false);
                                      
                                      // Afficher les informations mises à jour dans la partie formulaire de clôture
                                      // Le formulaire s'affichera automatiquement grâce à la mise à jour de clotureData
                                      
                                    } catch (error) {
                                      console.error('Erreur lors de la sauvegarde:', error);
                                      alert('Erreur lors de la sauvegarde de la clôture');
                                    } finally {
                                      // Désactiver le spinner
                                      setIsSavingCloture(false);
                                    }
                                  }}
                                >
                                  {isSavingCloture ? (
                                    <>
                                      <div style={{
                                        width: '16px',
                                        height: '16px',
                                        border: '2px solid #ffffff',
                                        borderTop: '2px solid transparent',
                                        borderRadius: '50%',
                                        animation: 'spin 1s linear infinite',
                                        marginRight: '8px'
                                      }}></div>
                                      Enregistrement...
                                    </>
                                  ) : (
                                    'Enregistrer'
                                  )}
                                </button>
                              </div>
            </div>
          </div>
        </div>
      )}
                        </div>
                      )}

                      {activeTab === 'facturation' && (
                        <div style={{ padding: '20px', height: '100%', display: 'flex', flexDirection: 'column' }}>
                          <h3 style={{ 
                            color: '#495057', 
                            fontSize: '18px',
                            fontWeight: 'normal',
                            marginBottom: '20px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '16px'
                          }}>
                            <span>Facturation</span>
                            <div style={{ 
                              display: 'flex', 
                              alignItems: 'center', 
                              gap: '8px',
                              flex: 1,
                              maxWidth: '300px'
                            }}>
                              <div style={{
                                flex: 1,
                                height: '8px',
                                backgroundColor: '#e9ecef',
                                borderRadius: '4px',
                                overflow: 'hidden',
                                position: 'relative'
                              }}>
                                <div style={{
                                  width: `${facturationProgress}%`,
                                  height: '100%',
                                  backgroundColor: facturationProgress === 100 ? '#28a745' : facturationProgress >= 50 ? '#ffc107' : '#dc3545',
                                  transition: 'width 0.3s ease',
                                  borderRadius: '4px'
                                }} />
                              </div>
                              <span style={{ 
                                fontSize: '14px', 
                                fontWeight: '500',
                                color: '#495057',
                                minWidth: '45px',
                                textAlign: 'right'
                              }}>
                                {facturationProgress}%
                              </span>
                            </div>
                          </h3>
                          
                          <div style={{ 
                            backgroundColor: '#ffffff', 
                            borderRadius: '8px', 
                            border: '1px solid #e9ecef', 
                            padding: '20px',
                            flex: 1,
                            overflowY: 'auto'
                          }}>
                            <form style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                              {/* Numéro dossier */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Numéro dossier *
                                </label>
                                <input
                                  type="text"
                                  value={factureForm.numero_dossier || dossierNumber || ''}
                                  onChange={(e) => handleFactureChange('numero_dossier', e.target.value)}
                                  disabled={true}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: '#e9ecef',
                                    cursor: 'not-allowed',
                                    opacity: '0.7'
                                  }}
                                  readOnly
                                />
                              </div>

                              {/* Termes de facturation */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Termes de facturation
                                </label>
                                <select
                                  value={factureForm.termes_facturation || ''}
                                  onChange={(e) => handleFactureChange('termes_facturation', e.target.value)}
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'pointer',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                >
                                  <option value="">Sélectionner...</option>
                                  <option value="Provisionné">Provisionné</option>
                                  <option value="Préfinancement">Préfinancement</option>
                                  <option value="Prépayé">Prépayé</option>
                                  <option value="Crédit">Crédit</option>
                                </select>
                              </div>

                              {/* Statut */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Statut
                                </label>
                                <select
                                  value={factureForm.statut || ''}
                                  onChange={(e) => handleFactureChange('statut', e.target.value)}
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'pointer',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                >
                                  <option value="">Sélectionner...</option>
                                  <option value="En attente">En attente</option>
                                  <option value="Validée">Validée</option>
                                  <option value="Transmise">Transmise</option>
                                  <option value="Payée">Payée</option>
                                  <option value="Annulée">Annulée</option>
                                </select>
                              </div>

                              {/* Date de Facturation */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Date de Facturation
                                </label>
                                <input
                                  type="date"
                                  value={factureForm.date_facturation || ''}
                                  onChange={(e) => handleFactureChange('date_facturation', e.target.value)}
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'pointer',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                />
                              </div>

                              {/* Délai Facturation (jours) */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Délai Facturation (jours)
                                </label>
                                <input
                                  type="number"
                                  value={factureForm.delai_facturation_jours || ''}
                                  onChange={(e) => handleFactureChange('delai_facturation_jours', parseInt(e.target.value) || '')}
                                  min="0"
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'pointer',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                />
                              </div>

                              {/* Numéro Facture */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Numéro Facture
                                </label>
                                <input
                                  type="text"
                                  value={factureForm.numero_facture || ''}
                                  onChange={(e) => handleFactureChange('numero_facture', e.target.value)}
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'pointer',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                  placeholder="Ex: FAC-2024-001"
                                />
                              </div>

                              {/* Montant Facture (USD) */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Montant Facture (USD)
                                </label>
                                <input
                                  type="number"
                                  value={factureForm.montant_facture_usd || ''}
                                  onChange={(e) => handleFactureChange('montant_facture_usd', parseFloat(e.target.value) || '')}
                                  step="0.01"
                                  min="0"
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'pointer',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                  placeholder="0.00"
                                />
                              </div>

                              {/* Date Validation */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Date Validation
                                </label>
                                <input
                                  type="date"
                                  value={factureForm.date_validation || ''}
                                  onChange={(e) => handleFactureChange('date_validation', e.target.value)}
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'pointer',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                />
                              </div>

                              {/* Date Transmission au Client */}
                              <div>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Date Transmission au Client
                                </label>
                                <input
                                  type="date"
                                  value={factureForm.date_transmission_client || ''}
                                  onChange={(e) => handleFactureChange('date_transmission_client', e.target.value)}
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'pointer',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                />
                              </div>

                              {/* Notes Facturation */}
                              <div style={{ gridColumn: '1 / -1' }}>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  Notes Facturation
                                </label>
                                <textarea
                                  value={factureForm.notes_facturation || ''}
                                  onChange={(e) => handleFactureChange('notes_facturation', e.target.value)}
                                  rows={3}
                                  disabled={factureSaved}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    border: '1px solid #ced4da',
                                    borderRadius: '4px',
                                    fontSize: '14px',
                                    resize: 'vertical',
                                    backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                    cursor: factureSaved ? 'not-allowed' : 'text',
                                    opacity: factureSaved ? '0.7' : '1'
                                  }}
                                  placeholder="Notes additionnelles sur la facturation..."
                                />
                              </div>

                              {/* PDF */}
                              <div style={{ gridColumn: '1 / -1' }}>
                                <label style={{ 
                                  display: 'block', 
                                  fontSize: '12px', 
                                  fontWeight: 'normal', 
                                  color: '#495057', 
                                  marginBottom: '6px' 
                                }}>
                                  PDF de la Facture
                                </label>
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                  <input
                                    type="file"
                                    accept=".pdf"
                                    onChange={handleFacturePDFChange}
                                    disabled={factureSaved}
                                    style={{
                                      flex: 1,
                                      padding: '8px 12px',
                                      border: '1px solid #ced4da',
                                      borderRadius: '4px',
                                      fontSize: '14px',
                                      backgroundColor: factureSaved ? '#e9ecef' : 'white',
                                      cursor: factureSaved ? 'not-allowed' : 'pointer',
                                      opacity: factureSaved ? '0.7' : '1'
                                    }}
                                  />
                                  {factureForm.pdf && (
                                    <button
                                      type="button"
                                      onClick={() => window.open(URL.createObjectURL(factureForm.pdf), '_blank')}
                                      style={{
                                        padding: '8px 16px',
                                        backgroundColor: '#0066cc',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      Voir le PDF
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Boutons d'action */}
                              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
                                {/* Bouton Modifier - visible seulement si une facture existe et est sauvegardée */}
                                {existingFacture && factureSaved && (
                                  <button
                                    type="button"
                                    onClick={handleFactureEdit}
                                    style={{
                                      padding: '10px 20px',
                                      backgroundColor: '#ffc107',
                                      color: 'white',
                                      border: 'none',
                                      borderRadius: '4px',
                                      fontSize: '14px',
                                      cursor: 'pointer',
                                      transition: 'all 0.2s',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px'
                                    }}
                                  >
                                    <i className="fas fa-edit" style={{ fontSize: '12px' }}></i>
                                    Modifier
                                  </button>
                                )}
                                
                                {/* Bouton Réinitialiser - visible seulement si pas de facture existante */}
                                {!existingFacture && (
                                  <button
                                    type="button"
                                    onClick={handleFactureReset}
                                    disabled={factureSaved}
                                    style={{
                                      padding: '10px 20px',
                                      backgroundColor: factureSaved ? '#6c757d' : '#6c757d',
                                      color: 'white',
                                      border: 'none',
                                      borderRadius: '4px',
                                      fontSize: '14px',
                                      cursor: factureSaved ? 'not-allowed' : 'pointer',
                                      transition: 'all 0.2s',
                                      opacity: factureSaved ? '0.5' : '1'
                                    }}
                                  >
                                    Réinitialiser
                                  </button>
                                )}
                                
                                {/* Bouton Enregistrer - visible seulement si pas de facture existante */}
                                {!existingFacture && (
                                  <button
                                    type="button"
                                    onClick={handleFactureSave}
                                    disabled={factureSaved || savingFacture}
                                    style={{
                                      padding: '10px 20px',
                                      backgroundColor: factureSaved ? '#28a745' : '#28a745',
                                      color: 'white',
                                      border: 'none',
                                      borderRadius: '4px',
                                      fontSize: '14px',
                                      cursor: (factureSaved || savingFacture) ? 'not-allowed' : 'pointer',
                                      transition: 'all 0.2s',
                                      opacity: (factureSaved || savingFacture) ? '0.7' : '1',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px'
                                    }}
                                  >
                                    {savingFacture ? (
                                      <>
                                        <i 
                                          className="fas fa-spinner fa-spin" 
                                          style={{ fontSize: '12px' }}
                                        ></i>
                                        Enregistrement...
                                      </>
                                    ) : factureSaved ? (
                                      'Facture enregistrée'
                                    ) : (
                                      'Enregistrer la facture'
                                    )}
                                  </button>
                                )}
                                
                                {/* Bouton Mettre à jour - visible seulement si une facture existe et en mode édition */}
                                {existingFacture && !factureSaved && (
                                  <button
                                    type="button"
                                    onClick={handleFactureUpdate}
                                    disabled={savingFacture}
                                    style={{
                                      padding: '10px 20px',
                                      backgroundColor: '#007bff',
                                      color: 'white',
                                      border: 'none',
                                      borderRadius: '4px',
                                      fontSize: '14px',
                                      cursor: savingFacture ? 'not-allowed' : 'pointer',
                                      transition: 'all 0.2s',
                                      opacity: savingFacture ? '0.7' : '1',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px'
                                    }}
                                  >
                                    {savingFacture ? (
                                      <>
                                        <i 
                                          className="fas fa-spinner fa-spin" 
                                          style={{ fontSize: '12px' }}
                                        ></i>
                                        Mise à jour...
                                      </>
                                    ) : (
                                      <>
                                        <i className="fas fa-save" style={{ fontSize: '12px' }}></i>
                                        Mettre à jour
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                            </form>
                          </div>
                        </div>
                      )}
                      
                    </div>
                  </div>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px', color: '#6c757d' }}>
                Aucune donnée trouvée pour ce dossier
                <div style={{ marginTop: '10px', fontSize: '12px', color: '#6c757d' }}>
                  Code recherché: <strong>{dossierNumber}</strong>
                </div>
              </div>
            )}
        </div>
      </div>

      {/* Modal de confirmation de clôture */}
      {showClotureConfirmModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '30px',
            maxWidth: '500px',
            width: '90%',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)'
          }}>
            <div style={{
              fontSize: '20px',
              fontWeight: 'normal',
              color: '#8b0000',
              marginBottom: '20px',
              textAlign: 'center'
            }}>
              Confirmation de clôture
            </div>
            
            <div style={{
              fontSize: '16px',
              color: '#495057',
              marginBottom: '25px',
              lineHeight: '1.5',
              textAlign: 'center'
            }}>
              Êtes-vous sûr de vouloir confirmer la clôture du dossier <strong>{dossierNumber}</strong> ?
              
            </div>
            
            <div style={{
              display: 'flex',
              gap: '12px',
              justifyContent: 'center'
            }}>
              <button
                style={{
                  padding: '10px 20px',
                  border: '1px solid #6c757d',
                  borderRadius: '4px',
                  backgroundColor: '#6c757d',
                  color: 'white',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#5a6268'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#6c757d'
                }}
                onClick={() => {
                  setShowClotureConfirmModal(false);
                }}
              >
                Annuler
              </button>
              
              <button
                style={{
                  padding: '10px 20px',
                  border: '1px solid #28a745',
                  borderRadius: '4px',
                  backgroundColor: '#28a745',
                  color: 'white',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#218838'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#28a745'
                }}
                onClick={async () => {
                  try {
                    // Fermer le modal de confirmation
                    setShowClotureConfirmModal(false);
                    
                    // Ouvrir le formulaire de clôture dans un modal
                    setShowClotureForm(true);
                  } catch (error) {
                    console.error('Erreur lors de l\'ouverture du formulaire de clôture:', error);
                    alert('Erreur lors de l\'ouverture du formulaire de clôture');
                  }
                }}
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de mise à jour des documents */}
      {showUpdateModal && tableFormData.length > 0 && (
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
          zIndex: 2000
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '8px',
            width: '900px',
            maxHeight: '80vh',
            overflow: 'auto',
            padding: '20px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '20px',
              paddingBottom: '10px',
              borderBottom: '1px solid #e9ecef'
            }}>
              <h3 style={{
                margin: 0,
                fontSize: '16px',
                fontWeight: 'normal',
                color: '#495057',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <span>✏️</span>
                <span>Mise à jour documentation dossier</span>
                <span style={{
                  background: 'linear-gradient(135deg, #6c757d 0%, #495057 50%, #343a40 100%)',
                  color: 'white',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 'normal',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  boxShadow: '0 2px 4px rgba(108, 117, 125, 0.3)'
                }}>
                  {dossierData?.["Numero dossier"] || dossierNumber}
                </span>
              </h3>
              <button
                onClick={() => {
                  setShowUpdateModal(false);
                  setDocumentToUpdate(null);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '20px',
                  cursor: 'pointer',
                  color: '#6c757d',
                  padding: '4px'
                }}
              >
                ×
              </button>
            </div>

            <div style={{ marginBottom: '20px' }}>
              {tableFormData.length > 0 && (
                <div style={{ 
                  backgroundColor: '#ffffff',
                  borderRadius: '8px',
                  border: '1px solid #e9ecef',
                  overflow: 'hidden',
                  maxHeight: '60vh',
                  overflowY: 'auto'
                }}>
                  <table style={{ 
                    width: '100%', 
                    borderCollapse: 'collapse',
                    fontSize: '12px',
                    tableLayout: 'fixed',
                    borderSpacing: '0'
                  }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8f9fa', position: 'sticky', top: 0, zIndex: 10 }}>
                        {Object.keys(tableFormData[0]).filter(key => key !== 'id').map((header) => (
                          <th key={header} style={{ 
                            padding: '10px 6px', 
                            textAlign: 'left',
                            fontWeight: 'normal',
                            color: '#495057',
                            borderBottom: '2px solid #dee2e6',
                            fontSize: '11px',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            minWidth: '220px',
                            width: '220px',
                            borderRight: '1px solid #dee2e6'
                          }}>
                            {header.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tableFormData.map((item, itemIndex) => (
                        <tr key={itemIndex} style={{
                          backgroundColor: itemIndex % 2 === 0 ? '#ffffff' : '#f8f9fa',
                          transition: 'background-color 0.2s ease'
                        }}>
                          {Object.keys(item).filter(key => key !== 'id').map((key, keyIndex) => {
                            const value = item[key] || '';
                            const isDateField = key.toLowerCase().includes('date');
                            const isFileField = key.toLowerCase().includes('fichier') || key.toLowerCase().includes('file');
                            const isFirstColumn = keyIndex === 0; // Première colonne uniquement
                            
                            return (
                              <td key={`${itemIndex}-${key}`} style={{ 
                                padding: '8px 6px',
                                borderBottom: '1px solid #dee2e6',
                                verticalAlign: 'middle',
                                fontSize: '11px',
                                borderRight: '1px solid #dee2e6'
                              }}>
                                {isFirstColumn ? (
                                  // Première colonne - lecture seule
                                  <div style={{
                                    padding: '6px 10px',
                                    backgroundColor: '#f8f9fa',
                                    borderRadius: '4px',
                                    fontSize: '13px',
                                    color: '#495057',
                                    border: '1px solid #dee2e6',
                                    minHeight: '34px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    fontWeight: '500',
                                    width: '100%'
                                  }}>
                                    {typeof value === 'object' ? JSON.stringify(value) : (value || 'Sans nom')}
                                  </div>
                                ) : isDateField ? (
                                  <input
                                    type="date"
                                    value={value ? new Date(value).toISOString().split('T')[0] : ''}
                                    onChange={(e) => {
                                      const newFormData = [...tableFormData];
                                      newFormData[itemIndex][key] = e.target.value;
                                      setTableFormData(newFormData);
                                    }}
                                    style={{
                                      width: '200px',
                                      height: '34px',
                                      padding: '6px 10px',
                                      border: '1px solid #dee2e6',
                                      borderRadius: '4px',
                                      fontSize: '13px',
                                      backgroundColor: 'white',
                                      boxSizing: 'border-box'
                                    }}
                                  />
                                ) : isFileField ? (
                                  <div>
                                    <input
                                      type="file"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          const newFormData = [...tableFormData];
                                          newFormData[itemIndex][key] = file.name;
                                          setTableFormData(newFormData);
                                        }
                                      }}
                                      style={{
                                        width: '200px',
                                        height: '34px',
                                        fontSize: '12px',
                                        padding: '6px',
                                        border: '1px solid #dee2e6',
                                        borderRadius: '4px',
                                        backgroundColor: 'white',
                                        boxSizing: 'border-box'
                                      }}
                                    />
                                    {value && (
                                      <div style={{
                                        marginTop: '4px',
                                        fontSize: '10px',
                                        color: '#6c757d',
                                        fontStyle: 'italic',
                                        wordBreak: 'break-all'
                                      }}>
                                        Actuel: {typeof value === 'object' ? JSON.stringify(value) : value}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <input
                                    type="text"
                                    value={typeof value === 'object' ? JSON.stringify(value) : (value || '')}
                                    onChange={(e) => {
                                      const newFormData = [...tableFormData];
                                      newFormData[itemIndex][key] = e.target.value;
                                      setTableFormData(newFormData);
                                    }}
                                    placeholder={`Saisir ${key.replace(/_/g, ' ')}`}
                                    style={{
                                      width: '200px',
                                      height: '34px',
                                      padding: '6px 10px',
                                      border: '1px solid #dee2e6',
                                      borderRadius: '4px',
                                      fontSize: '13px',
                                      backgroundColor: 'white',
                                      boxSizing: 'border-box'
                                    }}
                                  />
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px',
              paddingTop: '16px',
              borderTop: '1px solid #e9ecef'
            }}>
              <button
                onClick={() => {
                  setShowUpdateModal(false);
                  setTableFormData([]);
                  setSelectedFile(null);
                }}
                style={{
                  padding: '8px 16px',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px',
                  backgroundColor: '#f8f9fa',
                  color: '#495057',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  transition: 'background-color 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#e9ecef';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#f8f9fa';
                }}
              >
                Annuler
              </button>
              <button
                onClick={async () => {
                  try {
                    // Mettre à jour toute la documentation dans la base de données
                    const { error } = await supabase
                      .from('dossier')
                      .update({ documentation: JSON.stringify(tableFormData) })
                      .eq('ID', dossierData?.ID);

                    if (error) {
                      console.error('Erreur lors de la mise à jour:', error);
                      alert('Erreur lors de la mise à jour des documents');
                      return;
                    }

                    // Mettre à jour les données locales
                    setDossierData(prev => prev ? {
                      ...prev,
                      documentation: JSON.stringify(tableFormData)
                    } : null);

                    // Fermer le modal et réinitialiser
                    setShowUpdateModal(false);
                    setTableFormData([]);

                    console.log('✅ Documents mis à jour avec succès');
                    alert('Documents mis à jour avec succès');

                  } catch (error) {
                    console.error('❌ Erreur lors de la mise à jour:', error);
                    alert('Erreur lors de la mise à jour des documents');
                  }
                }}
                style={{
                  padding: '8px 16px',
                  border: 'none',
                  borderRadius: '4px',
                  backgroundColor: '#007bff',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  transition: 'background-color 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#0056b3';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#007bff';
                }}
              >
                Enregistrer les modifications
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal pour ajouter un nouveau document */}
      <FormModal
        isOpen={showAddDocumentModal}
        onClose={() => setShowAddDocumentModal(false)}
        title="Ajouter un nouveau document"
        onSubmit={handleAddNewDocumentSubmit}
        submitting={submittingNewDocument}
        submitText="Ajouter"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#495057' }}>
              Désignation *
            </label>
            <input
              type="text"
              value={newDocumentForm.designation}
              onChange={(e) => setNewDocumentForm({...newDocumentForm, designation: e.target.value})}
              style={{
                padding: '8px 12px',
                border: '1px solid #ced4da',
                borderRadius: '4px',
                fontSize: '14px',
                width: '100%',
                boxSizing: 'border-box'
              }}
              placeholder="Entrez la désignation du document"
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#495057' }}>
              Modes de transport *
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {[
                { value: 'aerien', label: 'aerien' },
                { value: 'maritime', label: 'maritime' },
                { value: 'routier', label: 'routier' }
              ].map((mode) => (
                <label key={mode.value} style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '14px',
                  cursor: 'pointer'
                }}>
                  <input
                    type="checkbox"
                    checked={newDocumentForm.modes_transport.includes(mode.value)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setNewDocumentForm({
                          ...newDocumentForm,
                          modes_transport: [...newDocumentForm.modes_transport, mode.value]
                        });
                      } else {
                        setNewDocumentForm({
                          ...newDocumentForm,
                          modes_transport: newDocumentForm.modes_transport.filter(m => m !== mode.value)
                        });
                      }
                    }}
                    style={{
                      width: '16px',
                      height: '16px'
                    }}
                  />
                  {mode.label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#495057' }}>
              Créé par
            </label>
            <input
              type="text"
              value={newDocumentForm.created_by}
              onChange={(e) => setNewDocumentForm({...newDocumentForm, created_by: e.target.value})}
              style={{
                padding: '8px 12px',
                border: '1px solid #ced4da',
                borderRadius: '4px',
                fontSize: '14px',
                width: '100%',
                boxSizing: 'border-box'
              }}
              placeholder="Entrez votre nom"
            />
          </div>
        </div>
      </FormModal>

      {/* Modaux pour les factures */}
      <FactureFournisseurModal
        isOpen={showFactureFournisseurModal}
        onClose={() => setShowFactureFournisseurModal(false)}
        numeroDossier={dossierData?.["Numero dossier"]}
        onSuccess={handleFactureSuccess}
      />
      
      <BulletinModal
        isOpen={showBulletinModal}
        onClose={() => setShowBulletinModal(false)}
      />
      
      <BoncaisseModal
        isOpen={showBoncaisseModal}
        onClose={() => setShowBoncaisseModal(false)}
      />
    </div>
    </>
  );
}

export default DossierDetailModal;
