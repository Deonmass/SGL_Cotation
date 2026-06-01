import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronDown, ClipboardEdit, Download, FileText, Loader2, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PDFDocument } from 'pdf-lib';
import Swal from 'sweetalert2';
import logo2 from '../images/logo2.png';
import { getHeaderOptionValues } from '../constants/headerFieldOptions';
import { useAuth } from '../contexts/AuthContext';

const termsAndConditionsPdfUrl = new URL('../docs/Termes and conditions.pdf', import.meta.url).href;

/** Référence stable pour le défaut de `availableNotesByType` (évite un nouveau `{}` à chaque rendu → relances infinies du useEffect d’aperçu PDF). */
const EMPTY_AVAILABLE_NOTES_BY_TYPE: Record<string, string[]> = {};

type CotationPreviewRow = {
  code?: string;
  client?: string;
  Scope?: string;
  scope?: string;
  gestionnaire_cotation?: string;
  Region?: string;
  region?: string;
  service_vendu?: string;
  nature?: string;
  categorie_nature?: string;
  'mode de transport'?: string;
  mouvement?: string;
  created_at?: string;
  Deadline?: string;
  deadline?: string;
  validité?: string;
  Langue?: string;
  langue?: string;
  statut?: string;
  validation_commercial?: string | null;
  validation_dg?: string | null;
  rejet?: string | null;
  note?: string;
  'Réference mail'?: string;
  type_cargo?: string;
  origine?: string;
  incoterm?: string;
  valeur_fob?: string;
  valeur_fret?: string;
  pol?: string;
  ref_client?: string;
  dg_info?: string;
  bureau_dedouanement?: string;
  mode_expedition?: string;
  lieu_livraison_finale?: string;
  colisage?: string;
  volume?: string;
  poids?: string;
  pod?: string;
  conteneur_40?: string;
  total_conteneurs?: string;
  delais_transit?: string;
  regime?: string;
  terminale?: string;
  nbl?: string;
  total_bl?: string;
  conteneur_20?: string;
  valeur_cif?: string;
  compagnie_maritime?: string;
  type_conteneur?: string;
  devise?: string;
  calculcbm?: string | number | null;
};

type PocOption = {
  id: number;
  nom_complet: string;
  email?: string;
  contact?: string;
};

type CargoHeaderItem = {
  id?: number | string;
  designation_fr: string;
  designation_en?: string;
  type_du_champs?: string;
  option?: string;
  value?: string;
};

type QuotationDetailLine = {
  id?: number | string;
  category: string;
  category_fr?: string;
  category_en?: string;
  category_type?: string;
  designation: string;
  designation_en?: string;
  unit: string;
  uomSymbol?: string;
  hasVat: boolean;
  qty: number;
  up: number;
  totalHt: number;
  vat: number;
  ttc: number;
  upBuy: number;
  buy: number;
  vatBuy: number;
  marge: number;
  linkedHeader?: string;
  terminalIds?: number[];
};

type TerminalOption = {
  id: number;
  designation: string;
  mode_transport?: string;
};

type NoteSection = {
  type: string;
  notes: string[];
};

interface CotationPreviewModalProps {
  isOpen: boolean;
  mode?: 'view' | 'edit';
  isEditMode?: boolean;
  row: CotationPreviewRow | null;
  documents?: string[];
  addingDocuments?: boolean;
  clientAddress: string;
  pocOptions: PocOption[];
  selectedPocId: number | null;
  fallbackPocEmail?: string;
  noteSections?: NoteSection[];
  onOpenAddNotesModal?: () => void;
  showAddNotesModal?: boolean;
  onCloseAddNotesModal?: () => void;
  availableNotesByType?: Record<string, string[]>;
  selectedNoteKeys?: string[];
  onToggleNoteSelection?: (key: string) => void;
  onRemoveNote?: (typeName: string, note: string) => void;
  onSetTypeNoteSelection?: (typeName: string, checked: boolean) => void;
  onConfirmAddNotes?: () => void;
  onRefreshNoteType?: (typeName: string) => void;
  getPreparedByLabel: (value?: string) => string;
  onClose: () => void;
  onSelectPoc: (id: number | null) => void;
  onActivateEdit?: () => void;
  onEditInformation?: () => void;
  onSaveCotation?: () => void;
  onSubmitCotation?: () => void;
  onValidateCotation?: () => void;
  onOpenRejectSidebar?: () => void;
  onOpenRejectHistory?: () => void;
  canUpdateCotation?: boolean;
  canSubmitCotation?: boolean;
  canDuplicateCotation?: boolean;
  canValidateCotation?: boolean;
  showPrimaryCotationActions?: boolean;
  showWonAction?: boolean;
  showRejectAction?: boolean;
  canShowRejectHistory?: boolean;
  onAddDocuments?: (files: File[]) => void;
  onOpenDocumentViewer?: (filePath: string) => void;
  cargoHeaders?: CargoHeaderItem[];
  onChangeCargoHeaderValue?: (index: number, value: string) => void;
  onRefreshCargoHeaders?: () => void;
  refreshingCargoHeaders?: boolean;
  onOpenCbmCalculator?: () => void;
  savingCotation?: boolean;
  quotationDetails?: QuotationDetailLine[];
  loadingQuotationDetails?: boolean;
  onChangeQuotationDetailValue?: (
    index: number,
    field: 'unit' | 'qty' | 'up' | 'totalHt' | 'vat' | 'ttc' | 'upBuy' | 'buy' | 'vatBuy' | 'marge',
    value: string
  ) => void;
  onToggleQuotationDetailVat?: (index: number) => void;
  onRemoveQuotationDetailLine?: (index: number) => void;
  onRemoveQuotationDetailCategory?: (category: string) => void;
  /** Retire toutes les lignes de détail (libellés) de la cotation en cours. */
  onRemoveAllQuotationDetails?: () => void;
  /** Déplace la ligne dans sa catégorie (ordre d’affichage / persistance JSON). */
  onMoveQuotationDetailLine?: (index: number, direction: 'up' | 'down') => void;
  onPatchQuotationDetailLine?: (
    index: number,
    patch: Partial<Pick<QuotationDetailLine, 'designation' | 'designation_en' | 'unit' | 'qty' | 'up' | 'upBuy' | 'hasVat' | 'linkedHeader'>>
  ) => void;
  onPersistQuotationDetailLine?: (
    index: number,
    patch: Partial<Pick<QuotationDetailLine, 'designation' | 'designation_en' | 'unit' | 'up' | 'upBuy' | 'hasVat' | 'linkedHeader' | 'category'>>
  ) => Promise<boolean>;
  onOpenAddLibellesModal?: () => void;
  showAddLibellesModal?: boolean;
  onCloseAddLibellesModal?: () => void;
  addLibelleOptions?: QuotationDetailLine[];
  allCategoryOptions?: string[];
  addLibelleSelectedIds?: Array<number | string>;
  onToggleAddLibelleSelection?: (id: number | string) => void;
  onConfirmAddLibelles?: (selectedRows: QuotationDetailLine[]) => void;
  loadingAddLibelles?: boolean;
  terminalValues?: string[];
  terminalOptions?: TerminalOption[];
  headerLinkOptions?: string[];
  uomOptions?: string[];
  uomSymbolByUom?: Record<string, string>;
  onCreateLibelle?: (input: {
    designation: string;
    designation_en?: string;
    category: string;
    unit: string;
    up: number;
    upBuy: number;
    hasVat: boolean;
    modeTransport: string;
    mouvement: string;
    terminals: number[];
    linkedHeader?: string;
  }) => Promise<QuotationDetailLine | null>;
  onRequestAddUom?: () => Promise<string | null>;
  onRequestAddCategory?: () => Promise<string | null>;
  onRequestAddTerminal?: (modeTransport: string) => Promise<TerminalOption | null>;
  templateMode?: boolean;
  onTemplateCodeChange?: (nextCode: string) => void;
  onPatchScope?: (value: string) => void;
  onDuplicateCotation?: () => void;
  duplicatingCotation?: boolean;
  templateReadOnly?: boolean;
  onEnableTemplateEdit?: () => void;
  onRefreshAllData?: () => void;
  /** Classe z-index du voile (ex. z-[200] pour s’afficher au-dessus d’un autre modal plein écran). */
  overlayZClass?: string;
  /** Affiche uniquement l’aperçu du PDF d’export (sans achat + CGV), dans un iframe — sans téléchargement. */
  embedExportPdfInIframe?: boolean;
  /** Avec embedExportPdfInIframe : panneau PDF intégré (sans voile modal plein écran). */
  embedExportPdfInline?: boolean;
  /** Actions à droite de la barre d’outils (ex. Détail complet) en mode inline. */
  embedInlineToolbarEnd?: ReactNode;
}

export default function CotationPreviewModal({
  isOpen,
  mode = 'view',
  isEditMode = false,
  row,
  documents = [],
  addingDocuments = false,
  pocOptions,
  selectedPocId,
  clientAddress,
  fallbackPocEmail,
  noteSections = [],
  onOpenAddNotesModal,
  showAddNotesModal = false,
  onCloseAddNotesModal,
  availableNotesByType = EMPTY_AVAILABLE_NOTES_BY_TYPE,
  selectedNoteKeys = [],
  onToggleNoteSelection,
  onRemoveNote,
  onSetTypeNoteSelection,
  onConfirmAddNotes,
  onRefreshNoteType,
  getPreparedByLabel,
  onClose,
  onSelectPoc,
  onActivateEdit,
  onEditInformation,
  onSaveCotation,
  onSubmitCotation,
  onValidateCotation,
  onOpenRejectSidebar,
  onOpenRejectHistory,
  canUpdateCotation = true,
  canSubmitCotation = true,
  canDuplicateCotation = true,
  canValidateCotation = false,
  showPrimaryCotationActions = true,
  showWonAction = true,
  showRejectAction = true,
  canShowRejectHistory = false,
  onAddDocuments,
  onOpenDocumentViewer,
  cargoHeaders = [],
  onChangeCargoHeaderValue,
  onRefreshCargoHeaders,
  refreshingCargoHeaders = false,
  onOpenCbmCalculator,
  savingCotation = false,
  quotationDetails = [],
  loadingQuotationDetails = false,
  onChangeQuotationDetailValue,
  onToggleQuotationDetailVat,
  onRemoveQuotationDetailLine,
  onRemoveQuotationDetailCategory,
  onRemoveAllQuotationDetails,
  onMoveQuotationDetailLine,
  onPatchQuotationDetailLine,
  onPersistQuotationDetailLine,
  onOpenAddLibellesModal,
  showAddLibellesModal = false,
  onCloseAddLibellesModal,
  addLibelleOptions = [],
  allCategoryOptions = [],
  addLibelleSelectedIds = [],
  onToggleAddLibelleSelection,
  onConfirmAddLibelles,
  loadingAddLibelles = false,
  terminalValues = [],
  terminalOptions = [],
  headerLinkOptions = [],
  uomOptions = [],
  uomSymbolByUom = {},
  onCreateLibelle,
  onRequestAddUom,
  onRequestAddCategory,
  onRequestAddTerminal,
  templateMode = false,
  onTemplateCodeChange,
  onPatchScope,
  onDuplicateCotation,
  duplicatingCotation = false,
  templateReadOnly = false,
  onEnableTemplateEdit,
  onRefreshAllData,
  overlayZClass = 'z-50',
  embedExportPdfInIframe = false,
  embedExportPdfInline = false,
  embedInlineToolbarEnd,
}: CotationPreviewModalProps) {
  const { agent } = useAuth();
  const [isLeftPanelHidden, setIsLeftPanelHidden] = useState(false);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [collapsedAddCategories, setCollapsedAddCategories] = useState<Record<string, boolean>>({});
  const [collapsedAddNoteTypes, setCollapsedAddNoteTypes] = useState<Record<string, boolean>>({});
  const [lineContextMenu, setLineContextMenu] = useState<{ x: number; y: number; index: number; category: string } | null>(null);
  const [printingWithPurchases, setPrintingWithPurchases] = useState(false);
  const [printingWithoutPurchases, setPrintingWithoutPurchases] = useState(false);
  const [embedPdfUrlSans, setEmbedPdfUrlSans] = useState<string | null>(null);
  const [embedPdfUrlAvec, setEmbedPdfUrlAvec] = useState<string | null>(null);
  const [embedPdfTab, setEmbedPdfTab] = useState<'sans' | 'avec'>('sans');
  const [embedPdfLoading, setEmbedPdfLoading] = useState(false);
  const [embedPdfError, setEmbedPdfError] = useState<string | null>(null);
  const printContentRef = useRef<HTMLDivElement | null>(null);
  const printNotesRef = useRef<HTMLDivElement | null>(null);
  const [editingLineIndex, setEditingLineIndex] = useState<number | null>(null);
  const [editingAddLibelleId, setEditingAddLibelleId] = useState<string | null>(null);
  const [editedAddLibellesById, setEditedAddLibellesById] = useState<Record<string, QuotationDetailLine>>({});
  const [customAddLibelles, setCustomAddLibelles] = useState<QuotationDetailLine[]>([]);
  const [customCategoryChoices, setCustomCategoryChoices] = useState<string[]>([]);
  const [customTerminalOptions, setCustomTerminalOptions] = useState<TerminalOption[]>([]);
  const [editLineDraft, setEditLineDraft] = useState<{ designation: string; designation_en: string; category: string; unit: string; up: string; upBuy: string; hasVat: boolean; modeTransport: string; mouvement: string; terminals: number[]; linkedHeader: string }>({
    designation: '',
    designation_en: '',
    category: '',
    unit: '',
    up: '0',
    upBuy: '0',
    hasVat: false,
    modeTransport: '',
    mouvement: '',
    terminals: [],
    linkedHeader: '',
  });
  const contextMenuLineMove = useMemo(() => {
    if (!lineContextMenu) return { canUp: false, canDown: false };
    const idx = lineContextMenu.index;
    const rowM = quotationDetails[idx];
    if (!rowM) return { canUp: false, canDown: false };
    const cat = rowM.category || 'Sans categorie';
    const indicesInCategory = quotationDetails
      .map((rItem, i) => ((rItem.category || 'Sans categorie') === cat ? i : -1))
      .filter((i) => i >= 0);
    const pos = indicesInCategory.indexOf(idx);
    return {
      canUp: pos > 0,
      canDown: pos >= 0 && pos < indicesInCategory.length - 1,
    };
  }, [lineContextMenu, quotationDetails]);
  const parsedClientName = (() => {
    const raw = String(row?.client || '').trim();
    if (!raw) return '';
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return String((parsed as Record<string, unknown>).client_name || '').trim() || raw;
      }
      return raw;
    } catch {
      return raw;
    }
  })();
  const selectedNotesByType = useMemo(() => {
    const map = new Map<string, string[]>();
    noteSections.forEach((section) => {
      const type = String(section.type || '').trim();
      if (!type) return;
      map.set(type, (section.notes || []).map((n) => String(n || '').trim()).filter(Boolean));
    });
    return map;
  }, [noteSections]);
  const noteTypeDisplayOrder = useMemo(() => {
    const base = Object.keys(availableNotesByType).filter((type) => type !== 'Comptes bancaires');
    const extras = noteSections
      .map((section) => String(section.type || '').trim())
      .filter((type) => type && type !== 'Comptes bancaires' && !base.includes(type));
    return [...base, ...extras, 'Comptes bancaires'];
  }, [availableNotesByType, noteSections]);
  const parsedClientPayload = useMemo(() => {
    const raw = String(row?.client || '').trim();
    if (!raw) return { client_name: '', poc_name: '', poc_phone: '', poc_email: '' };
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const data = parsed as Record<string, unknown>;
        return {
          client_name: String(data.client_name || ''),
          poc_name: String(data.poc_name || ''),
          poc_phone: String(data.poc_phone || ''),
          poc_email: String(data.poc_email || ''),
        };
      }
      return { client_name: raw, poc_name: '', poc_phone: '', poc_email: '' };
    } catch {
      return { client_name: raw, poc_name: '', poc_phone: '', poc_email: '' };
    }
  }, [row?.client]);
  const selectedPoc = pocOptions.find((p) => p.id === selectedPocId);
  const templateMask = 'XXXXXXXXXX';
  const parseTemplateCodeParts = (rawCode?: string) => {
    const raw = String(rawCode || '').trim();
    const match = raw.match(/^(?:TEMPLATE-|T-)?(\d{4})(?:-\d{2})?(?:-(.*))?$/i);
    const sequence = match?.[1] || '0000';
    const suffix = String(match?.[2] || '').trim();
    return { prefix: `T-${sequence}`, suffix };
  };
  const templateCodeParts = parseTemplateCodeParts(row?.code);
  const displayClientName = String(parsedClientPayload.client_name || parsedClientName || '').trim();
  const displayPocName = String(selectedPoc?.nom_complet || parsedClientPayload.poc_name || '').trim();
  const displayPocPhone = String(selectedPoc?.contact || parsedClientPayload.poc_phone || '').trim();
  const displayPocEmail = String(selectedPoc?.email || fallbackPocEmail || parsedClientPayload.poc_email || row?.['Réference mail'] || '').trim();
  const normalizeStatusKey = (value?: string) =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '');
  const normalizedStatus = normalizeStatusKey(String(row?.statut || ''));
  const displayStatusLabel = (() => {
    const raw = String(row?.statut || 'Draft');
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 1'))) return '1er validation';
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 2'))) return '2eme validation';
    return raw;
  })();
  const isAwaitingValidationStatus =
    normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 1')) ||
    normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 2'));
  const isValidatedStatus =
    normalizedStatus === normalizeStatusKey('validee') ||
    normalizedStatus === normalizeStatusKey('validée') ||
    normalizedStatus.includes(normalizeStatusKey('soumise'));
  const isRejectedStatus = normalizedStatus.includes('rejet') || normalizedStatus.includes('annul');
  const normalizePermissionToken = (value: string) =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/_+/g, '_');
  const singularizePermissionToken = (value: string) =>
    value.endsWith('s') ? value.slice(0, -1) : value;
  const isAllowedPermissionValue = (value: unknown): boolean => {
    if (value === true || value === 1) return true;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'oui';
    }
    return false;
  };
  const parsePermissionPayload = (raw: unknown): Record<string, unknown> | null => {
    if (!raw) return null;
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const hasExactCotationPermission = (action: string): boolean => {
    const actionKey = normalizePermissionToken(action);
    const menuTargets = ['ao-cotations', 'ao-cotation', 'paramettre']
      .map(normalizePermissionToken)
      .map(singularizePermissionToken);
    const permissionTree = parsePermissionPayload((agent as any)?.permission_cotation ?? agent?.permission);
    if (!permissionTree) return false;
    const walk = (node: unknown): boolean => {
      if (!node || typeof node !== 'object') return false;
      for (const [rawKey, rawValue] of Object.entries(node as Record<string, unknown>)) {
        const nodeKey = singularizePermissionToken(normalizePermissionToken(rawKey));
        if (menuTargets.includes(nodeKey) && rawValue && typeof rawValue === 'object') {
          for (const [actionName, allowed] of Object.entries(rawValue as Record<string, unknown>)) {
            if (normalizePermissionToken(actionName) === actionKey && isAllowedPermissionValue(allowed)) {
              return true;
            }
          }
        }
        if (rawValue && typeof rawValue === 'object' && walk(rawValue)) return true;
      }
      return false;
    };
    return walk(permissionTree);
  };
  const hasAnyCotationPermission = (action: string) => hasExactCotationPermission(action);
  const canValidateLevel1 = hasAnyCotationPermission('valider_niveau_1');
  const canValidateLevel2 = hasAnyCotationPermission('valider_niveau_2');
  const canRejectByPermission = hasAnyCotationPermission('annuler');
  const canMarkWonByPermission = hasAnyCotationPermission('marquer_gagne');
  const canUpdateByPermission = hasAnyCotationPermission('mettre_a_jour') || hasAnyCotationPermission('modifier');
  const canSubmitByPermission = hasAnyCotationPermission('soumettre') || hasAnyCotationPermission('creer');
  const canDuplicateByPermission = hasAnyCotationPermission('dupliquer');
  const extractValidatorEmail = (raw: unknown): string => {
    if (!raw) return '';
    if (typeof raw === 'object') return String((raw as { email?: string }).email || '').trim().toLowerCase();
    const text = String(raw).trim();
    if (!text) return '';
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') return String((parsed as { email?: string }).email || '').trim().toLowerCase();
    } catch {
      // Fallback to plain email text.
    }
    return text.toLowerCase();
  };
  const canCurrentUserActAsSelectedValidator = (() => {
    const currentUserEmail = String(agent?.email || '').trim().toLowerCase();
    if (!currentUserEmail || !row) return false;
    const isPendingLevel1 = normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 1'));
    if (isPendingLevel1 && canValidateLevel2) return true;
    if (isPendingLevel1) {
      if (!canValidateLevel1) return false;
      const level1ValidatorEmail = extractValidatorEmail(row.validation_commercial);
      return Boolean(level1ValidatorEmail) && level1ValidatorEmail === currentUserEmail;
    }
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 2'))) {
      if (!canValidateLevel2) return false;
      const level2ValidatorEmail = extractValidatorEmail(row.validation_dg);
      return Boolean(level2ValidatorEmail) && level2ValidatorEmail === currentUserEmail;
    }
    return false;
  })();
  const canValidateByRules = (() => {
    if (!canCurrentUserActAsSelectedValidator || !isAwaitingValidationStatus) return false;
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 1'))) {
      // Règle métier: le validateur niveau 2 peut agir dès le niveau 1.
      return canValidateLevel1 || canValidateLevel2;
    }
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 2'))) return canValidateLevel2;
    return false;
  })();
  const canRejectByRules = (() => {
    if (!canRejectByPermission || !canCurrentUserActAsSelectedValidator || !isAwaitingValidationStatus || isRejectedStatus) {
      return false;
    }
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 1'))) {
      // Règle métier: le validateur niveau 2 peut agir dès le niveau 1.
      return canValidateLevel1 || canValidateLevel2;
    }
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 2'))) {
      return canValidateLevel2;
    }
    return false;
  })();
  const canShowRejectHistoryByRules = canCurrentUserActAsSelectedValidator && Boolean(String(row?.rejet || '').trim());
  const canShowWonByRules = canMarkWonByPermission && isValidatedStatus;
  const canSubmitByRules = canSubmitByPermission && !isAwaitingValidationStatus && !isValidatedStatus && !isRejectedStatus;
  const statusBadgeClass = (() => {
    if (!normalizedStatus || normalizedStatus === normalizeStatusKey('draft')) return 'bg-slate-600 text-white';
    if (normalizedStatus.includes('rejet')) return 'bg-rose-600 text-white';
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 1'))) return 'bg-amber-500 text-white';
    if (normalizedStatus.includes(normalizeStatusKey('en attente validation niveau 2'))) return 'bg-orange-500 text-white';
    if (normalizedStatus === normalizeStatusKey('validée') || normalizedStatus === normalizeStatusKey('validee')) return 'bg-blue-600 text-white';
    if (normalizedStatus.includes('gagn')) return 'bg-emerald-600 text-white';
    if (normalizedStatus.includes('annul')) return 'bg-zinc-600 text-white';
    if (normalizedStatus.includes('soumise')) return 'bg-indigo-600 text-white';
    return 'bg-gray-600 text-white';
  })();
  const handleExportPdf = async (
    withPurchases: boolean,
    options?: { download?: boolean; silent?: boolean }
  ): Promise<Blob | void> => {
    const download = options?.download !== false;
    const silent = options?.silent === true;
    const langEn = (() => {
      const v = String(row?.Langue || row?.langue || '').trim().toLowerCase();
      return v.includes('english') || v.includes('anglais') || v === 'en';
    })();
    if (download) {
      if (withPurchases) {
        setPrintingWithPurchases(true);
      } else {
        setPrintingWithoutPurchases(true);
      }
    }
    if (!silent) {
      void Swal.fire({
        title: langEn ? 'Preparing PDF…' : 'Préparation du PDF…',
        text: langEn ? 'Please wait.' : 'Veuillez patienter.',
        allowOutsideClick: false,
        allowEscapeKey: false,
        showConfirmButton: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 24;
      const footerHeight = 52;
      const contentBottomY = pageHeight - footerHeight - 8;
      const pdfFont = 'helvetica';
      const pdfFontSize = 9;
      const footerFontSize = 7;
      const titleFontSize = 13;
      const sectionHeaderFontSize = 8.6;
      const notesFontSize = 8;
      const cargoHeaderFontSize = 7;
      const tableBodyFontSize = withPurchases ? 6.6 : pdfFontSize;
      const effectiveTableHeaderFontSize = sectionHeaderFontSize;
      const tableCellPadding = withPurchases ? 1.4 : 2.8;
      const toPdfNumericText = (value: number) =>
        numberFormatter
          .format(Number.isFinite(value) ? value : 0)
          .replace(/[\u00A0\u202F]/g, ' ');
      const toPdfIntegerText = (value: number) => String(Math.round(Number.isFinite(value) ? value : 0));
      const toPdfPercentText = (value: number) => `${toPdfNumericText(value)}%`;
      const repairMojibake = (value: string) => {
        const input = String(value || '');
        try {
          const bytes = Uint8Array.from(input, (char) => char.charCodeAt(0) & 0xff);
          const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
          const hasUtf8Junk = /[ÃÂ�]/.test(input);
          const decodedLooksBetter = !/[ÃÂ�]/.test(decoded) && decoded.trim().length > 0;
          if (hasUtf8Junk && decodedLooksBetter) return decoded;
        } catch {
          // keep original value if utf-8 re-decode fails
        }
        return input;
      };
      const toPdfText = (value: unknown) =>
        repairMojibake(String(value ?? ''))
          .replace(/[\u00A0\u202F]/g, ' ')
          .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');

      const drawFooter = () => {
        const y = pageHeight - footerHeight;
        doc.setDrawColor(210, 210, 210);
        doc.setLineWidth(0.6);
        doc.line(margin, y, pageWidth - margin, y);
        doc.setFont(pdfFont, 'normal');
        doc.setFontSize(footerFontSize);
        doc.setTextColor(68, 68, 68);
        const lineGap = 8;
        const textY0 = y + 10;
        const leftLines = ['Kinshasa Av, du livre N 157', 'immeuble Pauline, 3e Etage #302', 'C/GOMBE'];
        leftLines.forEach((line, i) => {
          doc.text(toPdfText(line), margin, textY0 + i * lineGap);
        });
        const centerLines = [
          'www.shippinggreatlakes.com',
          'RCCMCD/GOM/RCCM/15-8-0378 |',
          'ID NAT : 5-9NO5271 E | NIF A15192061 T',
        ];
        const rightLines = centerLines;
        rightLines.forEach((line, i) => {
          doc.text(toPdfText(line), pageWidth - margin, textY0 + i * lineGap, { align: 'right' });
        });
        doc.setTextColor(0, 0, 0);
      };

      const ensureSpace = (needed: number, cursorY: number) => {
        if (cursorY + needed <= contentBottomY) return cursorY;
        drawFooter();
        doc.addPage();
        return margin;
      };

      let cursorY = margin;
      const maxLogoW = 180;
      const logoW = maxLogoW;
      let logoH = 50;
      try {
        const imageProps = doc.getImageProperties(logo2);
        if (imageProps?.width && imageProps?.height) {
          const ratio = imageProps.height / imageProps.width;
          logoH = Math.max(32, Math.min(68, logoW * ratio));
        }
      } catch {
        // keep fallback dimensions
      }
      try {
        doc.addImage(logo2, 'PNG', margin, cursorY, logoW, logoH);
      } catch {
        // ignore logo loading issue on export
      }
      cursorY += logoH + 8;

      doc.setFont(pdfFont, 'bold');
      doc.setFontSize(titleFontSize);
      doc.setDrawColor(45, 60, 92);
      doc.rect(margin, cursorY, pageWidth - margin * 2, 24);
      doc.text(
        toPdfText(templateMode ? (row?.code || '-') : `COTATION #${row?.code || '-'}`),
        pageWidth / 2,
        cursorY + 16,
        { align: 'center' }
      );
      doc.setFillColor(225, 29, 72);
      doc.rect(margin, cursorY + 24, pageWidth - margin * 2, 3, 'F');
      cursorY += 34 + 14;

      // Client block (same structure as legacy design)
      doc.setFont(pdfFont, 'bold');
      doc.setFontSize(pdfFontSize);
      const leftX = margin + 2;
      const rightX = pageWidth / 2 + 6;
      const rightValueX = pageWidth - margin - 2;
      const rowsLeft: Array<[string, string]> = [
        [isEnglish ? 'Client :' : 'Client :', displayClientName || '-'],
        ['POC :', displayPocName || '-'],
        ['POC phone :', displayPocPhone || '-'],
        ['POC email :', displayPocEmail || '-'],
      ];
      const rowsRight: Array<[string, string]> = [
        ['Date :', row?.created_at ? new Date(row.created_at).toLocaleDateString(isEnglish ? 'en-US' : 'fr-FR') : '-'],
        [`${labels.validity} :`, `${row?.validité || '-'} jours`],
        [`${labels.preparedBy}`, templateMode ? templateMask : getPreparedByLabel(row?.gestionnaire_cotation)],
        ['Email :', templateMode ? templateMask : (row?.gestionnaire_cotation || '-')],
      ];
      rowsLeft.forEach(([label, value], idx) => {
        const y = cursorY + idx * 13;
        doc.text(toPdfText(label), leftX, y);
        doc.setFont(pdfFont, 'normal');
        doc.text(toPdfText(value), leftX + 50, y);
        doc.setFont(pdfFont, 'bold');
      });
      rowsRight.forEach(([label, value], idx) => {
        const y = cursorY + idx * 13;
        doc.text(toPdfText(label), rightX, y);
        doc.setFont(pdfFont, 'normal');
        doc.text(toPdfText(value), rightValueX, y, { align: 'right' });
        doc.setFont(pdfFont, 'bold');
      });
      cursorY += 4 * 13 + 6;

      const scopeBarH = 18;
      doc.setFillColor(255, 255, 255);
      doc.rect(margin, cursorY, pageWidth - margin * 2, scopeBarH, 'F');
      doc.setDrawColor(190, 190, 190);
      doc.setLineWidth(0.6);
      doc.line(margin, cursorY + scopeBarH, pageWidth - margin, cursorY + scopeBarH);
      doc.setFontSize(pdfFontSize);
      doc.text(toPdfText(`${labels.scope} : ${displayScope || '-'}`), margin + 6, cursorY + 12);
      doc.text(toPdfText(`${labels.service} : ${row?.service_vendu || '-'}`), pageWidth - margin - 6, cursorY + 12, { align: 'right' });
      cursorY += scopeBarH + 6;

      const cargoTitle = labels.cargoDetails;
      doc.setFillColor(194, 194, 194);
      doc.rect(margin, cursorY, pageWidth - margin * 2, 18, 'F');
      doc.setFont(pdfFont, 'bold');
      doc.setFontSize(sectionHeaderFontSize);
      doc.text(toPdfText(cargoTitle), margin + 6, cursorY + 12);
      cursorY += 20;

      const cargoRows = normalizedCargoHeaders.map((item) => [
        isEnglish ? (item.designation_en || item.designation_fr) : item.designation_fr,
        resolveCargoHeaderValue(item) || '-',
      ]);
      const cargoColumns: [string, string][][] = [[], [], []];
      cargoRows.forEach((entry, idx) => cargoColumns[idx % 3].push([String(entry[0]), String(entry[1])]));
      const maxCargo = Math.max(cargoColumns[0].length, cargoColumns[1].length, cargoColumns[2].length);
      doc.setTextColor(60, 60, 60);
      doc.setFont(pdfFont, 'normal');
      doc.setFontSize(cargoHeaderFontSize);
      for (let i = 0; i < maxCargo; i += 1) {
        cursorY = ensureSpace(12, cursorY);
        const y = cursorY + 8;
        [0, 1, 2].forEach((c) => {
          const item = cargoColumns[c][i];
          if (!item) return;
          const startX = margin + c * ((pageWidth - margin * 2) / 3);
          doc.setFont(pdfFont, 'bold');
          doc.text(toPdfText(`${item[0]}:`), startX + 2, y);
          doc.setFont(pdfFont, 'normal');
          doc.text(toPdfText(item[1]), startX + 88, y);
        });
        cursorY += 12;
      }
      doc.setTextColor(0, 0, 0);
      cursorY += 6;

      const quotationTableTop = cursorY;
      const tableStartPage = doc.getNumberOfPages();

      const tableHead = withPurchases
        ? [[
          labels.quotationDetails,
          labels.unit,
          labels.qty,
          isEnglish ? 'U.P' : 'P.U',
          'Total HT',
          isEnglish ? 'VAT 16%' : 'TVA 16%',
          'TTC',
          'UP Buy',
          'Buy',
          isEnglish ? 'VAT 16%' : 'TVA 16%',
          'TTC Achat',
          'Marge',
          '%',
        ]]
        : [[
          labels.quotationDetails,
          labels.unit,
          labels.qty,
          isEnglish ? 'U.P' : 'P.U',
          'Total HT',
          isEnglish ? 'VAT 16%' : 'TVA 16%',
          'TTC',
        ]];

      const bodyRows: (string | number)[][] = [];
      orderedGroupedQuotationEntries.forEach(([category, rows]) => {
        const totals = rows.reduce(
          (acc, item) => {
            const computed = recomputeDetail(item);
            return {
              totalHt: acc.totalHt + computed.totalHt,
              vat: acc.vat + computed.vat,
              ttc: acc.ttc + computed.ttc,
              buy: acc.buy + computed.buy,
              vatBuy: acc.vatBuy + computed.vatBuy,
              marge: acc.marge + computed.marge,
            };
          },
          { totalHt: 0, vat: 0, ttc: 0, buy: 0, vatBuy: 0, marge: 0 }
        );
        bodyRows.push(withPurchases ? [toPdfText(category), '', '', '', '', '', '', '', '', '', '', '', ''] : [toPdfText(category), '', '', '', '', '', '']);
        rows.forEach((item) => {
          const computed = recomputeDetail(item);
          const rowLabel = toPdfText(isEnglish ? (item.designation_en || item.designation) : item.designation);
          if (withPurchases) {
            bodyRows.push([
              rowLabel,
              item.uomSymbol || item.unit || '-',
              toPdfIntegerText(item.qty),
              toPdfNumericText(item.up),
              toPdfNumericText(computed.totalHt),
              toPdfNumericText(computed.vat),
              toPdfNumericText(computed.ttc),
              toPdfNumericText(item.upBuy),
              toPdfNumericText(computed.buy),
              toPdfNumericText(computed.vatBuy),
              toPdfNumericText(computed.buy + computed.vatBuy),
              toPdfNumericText(computed.marge),
              toPdfPercentText(computed.totalHt > 0 ? (computed.marge / computed.totalHt) * 100 : 0),
            ]);
          } else {
            bodyRows.push([
              rowLabel,
              item.uomSymbol || item.unit || '-',
              toPdfIntegerText(item.qty),
              toPdfNumericText(item.up),
              toPdfNumericText(computed.totalHt),
              toPdfNumericText(computed.vat),
              toPdfNumericText(computed.ttc),
            ]);
          }
        });
        if (withPurchases) {
          bodyRows.push([
            toPdfText(labels.subtotal),
            '',
            '',
            '',
            toPdfNumericText(totals.totalHt),
            toPdfNumericText(totals.vat),
            toPdfNumericText(totals.ttc),
            '',
            toPdfNumericText(totals.buy),
            toPdfNumericText(totals.vatBuy),
            toPdfNumericText(totals.buy + totals.vatBuy),
            toPdfNumericText(totals.marge),
            toPdfPercentText(totals.totalHt > 0 ? (totals.marge / totals.totalHt) * 100 : 0),
          ]);
        } else {
          bodyRows.push([
            toPdfText(labels.subtotal),
            '',
            '',
            '',
            toPdfNumericText(totals.totalHt),
            toPdfNumericText(totals.vat),
            toPdfNumericText(totals.ttc),
          ]);
        }
      });

      if (withPurchases) {
        bodyRows.push([
          '',
          '',
          '',
          toPdfText(isEnglish ? 'Grand total' : 'TOTAL'),
          toPdfNumericText(grandTotals.totalHt),
          toPdfNumericText(grandTotals.vat),
          toPdfNumericText(grandTotals.ttc),
          '',
          toPdfNumericText(grandTotals.buy),
          toPdfNumericText(grandTotals.vatBuy),
          toPdfNumericText(grandTotals.buy + grandTotals.vatBuy),
          toPdfNumericText(grandTotals.marge),
          toPdfPercentText(grandMarginPercent),
        ]);
      } else {
        bodyRows.push([
          '',
          '',
          '',
          toPdfText(isEnglish ? 'Grand total' : 'TOTAL'),
          toPdfNumericText(grandTotals.totalHt),
          toPdfNumericText(grandTotals.vat),
          toPdfNumericText(grandTotals.ttc),
        ]);
      }

      autoTable(doc, {
        startY: cursorY,
        head: tableHead,
        body: bodyRows,
        theme: 'plain',
        styles: {
          font: pdfFont,
          fontSize: tableBodyFontSize,
          cellPadding: tableCellPadding,
          valign: 'middle',
          overflow: 'linebreak',
          lineWidth: 0,
          textColor: [55, 55, 55],
        },
        headStyles: {
          fillColor: [194, 194, 194],
          textColor: [50, 50, 50],
          fontStyle: 'bold',
          fontSize: effectiveTableHeaderFontSize,
          halign: 'right',
          lineWidth: 0,
        },
        bodyStyles: { textColor: [55, 55, 55], lineWidth: 0 },
        columnStyles: {
          0: { halign: 'right', cellWidth: withPurchases ? 112 : 170 },
          1: { halign: 'right' },
          2: { halign: 'center' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
          7: { halign: 'right' },
          8: { halign: 'right' },
          9: { halign: 'right' },
          10: { halign: 'right' },
          11: { halign: 'right' },
          12: { halign: 'right' },
        },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index === 0) {
            data.cell.styles.halign = 'left';
          }
          if (data.section === 'head' && data.column.index === 2) {
            data.cell.styles.halign = 'center';
          }
          if (data.section !== 'body') return;
          const rawRow = Array.isArray(data.row.raw) ? data.row.raw : [];
          const firstCell = String(rawRow[0] ?? '').trim();
          const hasOnlyFirst =
            firstCell.length > 0 &&
            rawRow.slice(1).every((v) => String(v ?? '').trim() === '');
          const isSubtotal = firstCell === labels.subtotal;
          const totalLabelCell = String(rawRow[3] ?? '').trim();
          const isGrandTotal = totalLabelCell === 'TOTAL' || totalLabelCell === 'Grand total';

          if (hasOnlyFirst && !isSubtotal && !isGrandTotal) {
            data.cell.styles.halign = 'left';
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.overflow = 'visible';
            data.cell.styles.cellPadding = { top: 3, right: 2.8, bottom: 2, left: 1.5 };
          }

          if (isSubtotal) {
            data.cell.styles.fillColor = [242, 242, 243];
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.cellPadding = { top: 1.2, right: 2.2, bottom: 1.2, left: 2.2 };
          }

          if (isGrandTotal) {
            if (data.column.index < 3) {
              data.cell.styles.fillColor = [255, 255, 255];
              data.cell.styles.fontStyle = 'normal';
            } else {
              data.cell.styles.fillColor = [194, 194, 194];
              data.cell.styles.fontStyle = 'bold';
            }
            data.cell.styles.textColor = [50, 50, 50];
            data.cell.styles.halign = 'right';
          }
        },
        didDrawPage: () => {
          drawFooter();
        },
        margin: { left: margin, right: margin, bottom: footerHeight + 6 },
      });

      const lastTable = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable;
      const tableEndY = lastTable?.finalY;
      const tableEndPage = doc.getNumberOfPages();
      const boxWidth = pageWidth - margin * 2;
      if (
        tableStartPage === tableEndPage
        && typeof quotationTableTop === 'number'
        && typeof tableEndY === 'number'
      ) {
        const boxHeight = tableEndY - quotationTableTop;
        if (Number.isFinite(boxHeight) && boxHeight > 0 && boxWidth > 0) {
          doc.setPage(tableStartPage);
          doc.setDrawColor(75, 75, 75);
          doc.setLineWidth(0.8);
          doc.rect(margin, quotationTableTop, boxWidth, boxHeight);
        }
      }

      const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY;
      let notesY = ensureSpace(60, finalY + 8);
      const notesStartPage = doc.getNumberOfPages();
      const notesStartY = notesY;
      doc.setFillColor(194, 194, 194);
      doc.rect(margin, notesY, pageWidth - margin * 2, 16, 'F');
      doc.setFont(pdfFont, 'bold');
      doc.setFontSize(sectionHeaderFontSize);
      doc.text(toPdfText(labels.notes), pageWidth / 2, notesY + 11, { align: 'center' });
      notesY += 20;

      doc.setFont(pdfFont, 'normal');
      doc.setFontSize(notesFontSize);
      noteTypeDisplayOrder.forEach((typeName) => {
        const selectedNotes = selectedNotesByType.get(typeName) || [];
        const availableNotes = availableNotesByType[typeName] || [];
        const notesForType =
          typeName.toLowerCase() === 'exclusions'
            ? (selectedNotes.length > 0 ? selectedNotes : availableNotes)
            : selectedNotes;
        if (notesForType.length === 0) return;
        notesY = ensureSpace(14, notesY);
        doc.setFont(pdfFont, 'bold');
        doc.text(toPdfText(typeName), margin + 4, notesY + 8);
        notesY += 12;
        doc.setFont(pdfFont, 'normal');
        notesForType.forEach((note) => {
          notesY = ensureSpace(12, notesY);
          doc.text(toPdfText(`- ${note}`), margin + 10, notesY + 8);
          notesY += 11;
        });
      });
      const notesEndPage = doc.getNumberOfPages();
      const notesEndY = notesY + 4;
      for (let page = notesStartPage; page <= notesEndPage; page += 1) {
        doc.setPage(page);
        const isFirstPage = page === notesStartPage;
        const isLastPage = page === notesEndPage;
        const topY = isFirstPage ? notesStartY : margin;
        const bottomY = isLastPage ? Math.min(notesEndY, contentBottomY) : contentBottomY;
        const borderHeight = bottomY - topY;
        if (borderHeight > 0) {
          // Keep one continuous visible frame around the full notes area.
          doc.setDrawColor(35, 35, 35);
          doc.setLineWidth(1.3);
          doc.rect(margin, topY, pageWidth - margin * 2, borderHeight);
        }
      }
      doc.setPage(notesEndPage);

      const filename = withPurchases
        ? `cotation-${String(row?.code || 'preview')}-avec-achats.pdf`
        : `cotation-${String(row?.code || 'preview')}-sans-achats.pdf`;

      let outBlob: Blob;
      if (withPurchases) {
        outBlob = doc.output('blob');
      } else {
        const generatedBytes = doc.output('arraybuffer');
        const termsResponse = await fetch(termsAndConditionsPdfUrl);
        if (!termsResponse.ok) {
          throw new Error(`Impossible de charger Termes and conditions.pdf (${termsResponse.status})`);
        }
        const termsBytes = await termsResponse.arrayBuffer();
        const mergedPdf = await PDFDocument.create();
        const generatedPdf = await PDFDocument.load(generatedBytes);
        const termsPdf = await PDFDocument.load(termsBytes);
        const generatedPages = await mergedPdf.copyPages(generatedPdf, generatedPdf.getPageIndices());
        generatedPages.forEach((page) => mergedPdf.addPage(page));
        const termsPages = await mergedPdf.copyPages(termsPdf, termsPdf.getPageIndices());
        termsPages.forEach((page) => mergedPdf.addPage(page));
        const mergedBytes = await mergedPdf.save();
        outBlob = new Blob([mergedBytes], { type: 'application/pdf' });
      }

      if (download) {
        const url = URL.createObjectURL(outBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }

      if (!silent) Swal.close();
      return download ? undefined : outBlob;
    } catch (error) {
      console.error('[print-with-purchases-error]', error);
      if (!silent) {
        Swal.close();
        await Swal.fire({
          icon: 'error',
          title: langEn ? 'Export failed' : 'Export impossible',
          text: error instanceof Error ? error.message : String(error),
        });
      }
      throw error;
    } finally {
      if (download) {
        if (withPurchases) {
          setPrintingWithPurchases(false);
        } else {
          setPrintingWithoutPurchases(false);
        }
      }
    }
  };
  const handleExportPdfRef = useRef(handleExportPdf);
  handleExportPdfRef.current = handleExportPdf;

  const embedPdfUrlsRef = useRef<{ sans: string | null; avec: string | null }>({ sans: null, avec: null });
  const embedPdfGenRef = useRef(0);

  useEffect(() => {
    const revokeAll = () => {
      const { sans, avec } = embedPdfUrlsRef.current;
      if (sans) URL.revokeObjectURL(sans);
      if (avec) URL.revokeObjectURL(avec);
      embedPdfUrlsRef.current = { sans: null, avec: null };
    };

    if (!embedExportPdfInIframe || !isOpen || !row) {
      revokeAll();
      setEmbedPdfUrlSans(null);
      setEmbedPdfUrlAvec(null);
      setEmbedPdfError(null);
      setEmbedPdfLoading(false);
      setEmbedPdfTab('sans');
      return;
    }
    let cancelled = false;
    const gen = ++embedPdfGenRef.current;
    revokeAll();
    setEmbedPdfUrlSans(null);
    setEmbedPdfUrlAvec(null);
    setEmbedPdfTab('sans');
    setEmbedPdfLoading(true);
    setEmbedPdfError(null);
    void (async () => {
      try {
        const [blobSans, blobAvec] = await Promise.all([
          handleExportPdfRef.current(false, { download: false, silent: true }),
          handleExportPdfRef.current(true, { download: false, silent: true }),
        ]);
        if (cancelled || gen !== embedPdfGenRef.current) return;
        if (!blobSans || !blobAvec) {
          if (!cancelled && gen === embedPdfGenRef.current) {
            setEmbedPdfError('Aperçu PDF incomplet (génération).');
          }
          return;
        }
        const urlSans = URL.createObjectURL(blobSans);
        const urlAvec = URL.createObjectURL(blobAvec);
        if (cancelled || gen !== embedPdfGenRef.current) {
          URL.revokeObjectURL(urlSans);
          URL.revokeObjectURL(urlAvec);
          return;
        }
        embedPdfUrlsRef.current = { sans: urlSans, avec: urlAvec };
        setEmbedPdfUrlSans(urlSans);
        setEmbedPdfUrlAvec(urlAvec);
      } catch (e) {
        if (!cancelled && gen === embedPdfGenRef.current) {
          setEmbedPdfError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!cancelled && gen === embedPdfGenRef.current) setEmbedPdfLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      revokeAll();
    };
  }, [
    embedExportPdfInIframe,
    isOpen,
    row,
    quotationDetails,
    cargoHeaders,
    noteSections,
    availableNotesByType,
    selectedPocId,
    templateMode,
    fallbackPocEmail,
    clientAddress,
    // getPreparedByLabel : ne pas mettre ici (souvent inline `() => …` → nouvelle ref à chaque rendu → boucle « Génération… »).
  ]);

  useEffect(() => {
    if (!embedExportPdfInIframe || embedExportPdfInline || !isOpen || !row) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [embedExportPdfInIframe, embedExportPdfInline, isOpen, row, onClose]);

  const handlePrintWithPurchases = async () => {
    await handleExportPdf(true);
  };
  const handlePrintWithoutPurchases = async () => {
    await handleExportPdf(false);
  };
  const infoRows: Array<[string, string]> = [
    ['Code', row?.code || '-'],
    ...(displayClientName ? [['Client', displayClientName] as [string, string]] : []),
    ...(displayPocName ? [['POC', displayPocName] as [string, string]] : []),
    ...(displayPocPhone ? [['POC phone', displayPocPhone] as [string, string]] : []),
    ...(displayPocEmail ? [['POC email', displayPocEmail] as [string, string]] : []),
    ['Gestionnaire', getPreparedByLabel(row?.gestionnaire_cotation)],
    ['Region', row?.Region || row?.region || '-'],
    ['Service', row?.service_vendu || '-'],
    ['Nature', row?.nature || '-'],
    ['Categorie nature', row?.categorie_nature || '-'],
    ['Mode transport', row?.['mode de transport'] || '-'],
    ['Mouvement', row?.mouvement || '-'],
    ['Date reception', row?.created_at ? new Date(row.created_at).toLocaleString('fr-FR') : '-'],
    ['Deadline', row?.Deadline || row?.deadline || '-'],
    ['Validite', row?.validité || '-'],
    ['Langue', row?.Langue || row?.langue || '-'],
    ['Statut', displayStatusLabel],
    ['Reference email', row?.['Réference mail'] || '-'],
  ];
  const effectiveCanUpdateCotation = canUpdateCotation && canUpdateByPermission;
  const effectiveCanSubmitCotation = canSubmitCotation && canSubmitByRules;
  const effectiveCanDuplicateCotation = canDuplicateCotation && canDuplicateByPermission && canUpdateByPermission;
  const effectiveCanValidateCotation = canValidateCotation && canValidateByRules;
  const effectiveShowRejectAction = showRejectAction && canRejectByRules;
  const effectiveCanShowRejectHistory =
    canShowRejectHistory &&
    (canShowRejectHistoryByRules || Boolean(String(row?.rejet || '').trim()));
  const effectiveShowWonAction = showWonAction && canShowWonByRules;
  const effectiveShowPrimaryCotationActions = showPrimaryCotationActions && effectiveCanUpdateCotation;
  if (!isOpen || !row) return null;
  const languageValue = String(row.Langue || row.langue || '').trim().toLowerCase();
  const isEnglish = languageValue.includes('english') || languageValue.includes('anglais') || languageValue === 'en';
  const currentModeTransport = String(row['mode de transport'] || '').trim();
  const currentMouvement = String(row.mouvement || '').trim();
  const labels = isEnglish
    ? {
        editQuotation: 'Edit quotation',
        quotation: 'Quotation',
        update: 'Update',
        submit: 'Submit',
        saving: 'Saving...',
        save: 'Save',
        summary: 'Summary',
        won: 'Won',
        reject: 'Reject',
        send: 'Send',
        documents: 'Documents',
        export: 'Export',
        exportWithPurchases: 'Export PDF with purchases',
        exportWithoutPurchases: 'Export PDF without purchases',
        showInfo: 'Show details',
        quotationInfo: 'Quotation information',
        manager: 'Manager',
        region: 'Region',
        service: 'Service',
        natureCategory: 'Nature category',
        transportMode: 'Transport mode',
        receptionDate: 'Received on',
        validity: 'Validity',
        status: 'Status',
        emailReference: 'Email reference',
        folderDocuments: 'Folder documents',
        addingDocuments: 'Adding...',
        addDocuments: 'Add documents',
        noDocument: 'No document',
        client: 'Client:',
        address: 'Address:',
        date: 'Date:',
        preparedBy: 'Prepared by:',
        hideLeftPanel: 'Hide left panel',
        cargoDetails: 'Cargo details',
        calculateCbm: 'Calculate CBM',
        openCbm: 'Open CBM calculator',
        noHeaderForService: 'No configured header for this service.',
        select: 'Select',
        enterValue: 'Enter a value',
        quotationDetails: 'Quotation details',
        scope: 'Scope',
        unit: 'UOM',
        qty: 'Qty',
        noLabelFound: 'No label found for this movement/transport mode.',
        subtotal: 'S/Total',
        notes: 'Notes',
      }
    : {
        editQuotation: 'Edition cotation',
        quotation: 'Cotation',
        update: 'Mettre a jour',
        submit: 'Soumettre',
        saving: 'Sauvegarde...',
        save: 'Sauvegarder',
        summary: 'Resume',
        won: 'Won',
        reject: 'Reject',
        send: 'Send',
        documents: 'Documents',
        export: 'Export',
        exportWithPurchases: 'PDF avec achat',
        exportWithoutPurchases: 'PDF sans achat',
        showInfo: 'Afficher infos',
        quotationInfo: 'Informations cotation',
        manager: 'Gestionnaire',
        region: 'Region',
        service: 'Service',
        natureCategory: 'Categorie nature',
        transportMode: 'Mode transport',
        receptionDate: 'Date reception',
        validity: 'Validite',
        status: 'Statut',
        emailReference: 'Reference email',
        folderDocuments: 'Documents du dossier',
        addingDocuments: 'Ajout en cours...',
        addDocuments: 'Ajouter des documents',
        noDocument: 'Aucun document',
        client: 'Client :',
        address: 'Adresse :',
        date: 'Date :',
        preparedBy: 'Préparé :',
        hideLeftPanel: 'Masquer le panneau gauche',
        cargoDetails: 'Details Cargo',
        calculateCbm: 'Calculer CBM',
        openCbm: 'Ouvrir calcul CBM',
        noHeaderForService: 'Aucun header configure pour ce service.',
        select: 'Selectionner',
        enterValue: 'Saisir une valeur',
        quotationDetails: 'Details cotation',
        scope: 'Scope',
        unit: 'Unité',
        qty: 'Qté',
        noLabelFound: 'Aucun libelle trouve pour ce mouvement/mode transport.',
        subtotal: 'S/Total',
        notes: 'Notes',
      };
  const getFileDisplayName = (pathOrName: string) => {
    const chunks = String(pathOrName).split('/');
    return chunks[chunks.length - 1] || pathOrName;
  };
  const normalizeText = (value: string) =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  const normalizedCargoHeaders = cargoHeaders.map((item) => ({
    ...item,
    designation_fr: item.designation_fr || item.designation_en || '—',
    type_du_champs: item.type_du_champs || 'Zone de saisie',
    option: item.option || '',
    value: item.value || '',
  }));
  const normalizedService = normalizeText(String(row?.service_vendu || '')).replace(/[\s-]+/g, '');
  const isAirFreightService =
    normalizedService.includes('airfreight')
    || normalizedService.includes('airfrieght')
    || normalizedService.includes('airfret');
  const isOceanFreightService =
    normalizedService.includes('oceanfreight')
    || normalizedService.includes('seafreight')
    || normalizedService.includes('oceanfret')
    || normalizedService.includes('maritime');
  const shouldLinkCbmToCargoHeaders = isAirFreightService;
  const hasAppliedCbmValues = Boolean(String(row?.calculcbm || '').trim());
  const isCbmManagedHeader = (item: CargoHeaderItem) => {
    const key = normalizeText(`${item.designation_fr || ''} ${item.designation_en || ''}`);
    const compactKey = key.replace(/\s+/g, '');
    const isVolume = key.includes('volume') || key.includes('cbm');
    const isPoidsBrut = key.includes('poids brut') || key.includes('gross weight') || key.includes('brut weight');
    const isPoidsNet = key.includes('poids net') || key.includes('net weight');
    const isCont20 = (key.includes('conteneur') || key.includes('container')) && key.includes('20');
    const isCont40 = (key.includes('conteneur') || key.includes('container')) && key.includes('40');
    const isTotalConteneur =
      (
        (key.includes('total') || key.includes('nombre') || key.includes('nbr') || key.includes('count')) &&
        (key.includes('conteneur') || key.includes('container'))
      ) ||
      compactKey.includes('totalconteneur') ||
      compactKey.includes('totalcontainer');
    return isVolume || isPoidsBrut || isPoidsNet || isCont20 || isCont40 || isTotalConteneur;
  };
  const resolveCargoHeaderValue = (item: CargoHeaderItem) => {
    const explicitValue = String(item.value || '').trim();
    const headerLabel = normalizeText(String(item.designation_fr || item.designation_en || ''));
    const isCurrencyHeader = headerLabel.includes('devise') || headerLabel.includes('currency');
    if (isCurrencyHeader) {
      const rawCurrency = String(explicitValue || row?.devise || '').trim();
      if (!rawCurrency) return '';
      const optionValues = item.option === 'list_terminaux' ? terminalValues : getHeaderOptionValues(item.option);
      const normalizedRaw = rawCurrency.toUpperCase();
      const currencyCode = normalizedRaw.split(/[\s-]/).find(Boolean) || normalizedRaw;
      const matchingOption = optionValues.find((optionValue) => {
        const normalizedOption = String(optionValue || '').trim().toUpperCase();
        return normalizedOption === normalizedRaw || normalizedOption.startsWith(`${currencyCode} `) || normalizedOption.startsWith(`${currencyCode}-`);
      });
      return matchingOption || currencyCode;
    }
    if (explicitValue) return explicitValue;
    const isNatureHeader = headerLabel === 'nature' || headerLabel.startsWith('nature ');
    if (isNatureHeader) {
      return String(row?.nature || '').trim();
    }
    return '';
  };
  const hasCbmOption = normalizedCargoHeaders.some((item) => item.option === 'calcul cbm');
  const groupedQuotationDetails = quotationDetails.reduce<Record<string, QuotationDetailLine[]>>((acc, row) => {
    const key = row.category || 'Sans categorie';
    if (!acc[key]) acc[key] = [];
    acc[key].push(row);
    return acc;
  }, {});
  const orderedGroupedQuotationEntries = Object.entries(groupedQuotationDetails).sort(([categoryA, rowsA], [categoryB, rowsB]) => {
    const typeA = normalizeText(String(rowsA[0]?.category_type || ''));
    const typeB = normalizeText(String(rowsB[0]?.category_type || ''));
    const keyA = String(rowsA[0]?.category_fr || rowsA[0]?.category_en || categoryA || '').trim().toLowerCase();
    const keyB = String(rowsB[0]?.category_fr || rowsB[0]?.category_en || categoryB || '').trim().toLowerCase();
    const isPrestationA = typeA.includes('prestation') || keyA.includes('prestation') || keyA.includes('shipping gl services');
    const isPrestationB = typeB.includes('prestation') || keyB.includes('prestation') || keyB.includes('shipping gl services');
    if (isPrestationA !== isPrestationB) return isPrestationA ? 1 : -1;
    return keyA.localeCompare(keyB, undefined, { sensitivity: 'base' });
  });
  const numberFormatter = new Intl.NumberFormat(isEnglish ? 'en-US' : 'fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatAmount = (value: number) => numberFormatter.format(Number.isFinite(value) ? value : 0);
  const formatPercent = (value: number) => `${numberFormatter.format(Number.isFinite(value) ? value : 0)}%`;
  const effectiveAddLibelles = [
    ...addLibelleOptions.map((row) => {
      const key = String(row.id ?? '');
      return editedAddLibellesById[key] || row;
    }),
    ...customAddLibelles,
  ];
  const uniqueEffectiveAddLibelles = (() => {
    const seen = new Set<string>();
    return effectiveAddLibelles.filter((row) => {
      const fr = String(row.designation || '').trim().toLowerCase();
      const en = String(row.designation_en || '').trim().toLowerCase();
      const pair = [fr, en].filter(Boolean).sort().join('||');
      const key = `${String(row.category || '').trim().toLowerCase()}::${pair || fr || en}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  })();
  const groupedAddLibelleOptions = uniqueEffectiveAddLibelles.reduce<Record<string, QuotationDetailLine[]>>((acc, row) => {
    const key = row.category || 'Sans categorie';
    if (!acc[key]) acc[key] = [];
    acc[key].push(row);
    return acc;
  }, {});
  const orderedGroupedAddLibelleEntries = Object.entries(groupedAddLibelleOptions).sort(([categoryA, rowsA], [categoryB, rowsB]) => {
    const typeA = normalizeText(String(rowsA[0]?.category_type || ''));
    const typeB = normalizeText(String(rowsB[0]?.category_type || ''));
    const keyA = String(rowsA[0]?.category_fr || rowsA[0]?.category_en || categoryA || '').trim().toLowerCase();
    const keyB = String(rowsB[0]?.category_fr || rowsB[0]?.category_en || categoryB || '').trim().toLowerCase();
    const isPrestationA = typeA.includes('prestation') || keyA.includes('prestation') || keyA.includes('shipping gl services');
    const isPrestationB = typeB.includes('prestation') || keyB.includes('prestation') || keyB.includes('shipping gl services');
    if (isPrestationA !== isPrestationB) return isPrestationA ? 1 : -1;
    return keyA.localeCompare(keyB, undefined, { sensitivity: 'base' });
  });
  const existingLibelleIds = new Set(quotationDetails.filter((row) => row.id != null).map((row) => String(row.id)));
  const canAddSelectedLibelles = addLibelleSelectedIds.length > 0;
  const uomChoices = uomOptions.length > 0
    ? uomOptions
    : Array.from(new Set(effectiveAddLibelles.map((item) => String(item.unit || '').trim()).filter(Boolean)));
  const categoryChoices = Array.from(
    new Set([...allCategoryOptions, ...Object.keys(groupedAddLibelleOptions), ...customCategoryChoices])
  ).filter(Boolean);
  const linkedHeaderChoices = headerLinkOptions.length > 0
    ? headerLinkOptions
    : Array.from(
        new Set(
          cargoHeaders
            .map((header) => String(header.designation_fr || header.designation_en || '').trim())
            .filter(Boolean)
        )
      );
  const allTerminalOptions = [...terminalOptions, ...customTerminalOptions];
  const filteredCargoTerminalValues = (() => {
    const selectedMode = String(currentModeTransport || '').trim().toLowerCase();
    if (!selectedMode) return terminalValues;
    const fromOptions = allTerminalOptions
      .filter((terminal) => String(terminal.mode_transport || '').trim().toLowerCase() === selectedMode)
      .map((terminal) => String(terminal.designation || '').trim())
      .filter(Boolean);
    if (fromOptions.length > 0) return Array.from(new Set(fromOptions));
    return terminalValues;
  })();
  const filteredTerminalOptions = allTerminalOptions.filter((terminal) => {
    const selectedMode = String(editLineDraft.modeTransport || '').trim().toLowerCase();
    if (!selectedMode) return true;
    return String(terminal.mode_transport || '').trim().toLowerCase() === selectedMode;
  });
  const parseNumber = (value: string) => {
    const parsed = Number(String(value || '').replace(',', '.').trim());
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const recomputeDetail = (row: QuotationDetailLine): QuotationDetailLine => {
    const qty = Number.isFinite(row.qty) ? row.qty : 0;
    const up = Number.isFinite(row.up) ? row.up : 0;
    const upBuy = Number.isFinite(row.upBuy) ? row.upBuy : 0;
    const hasVat = !isExonerationRegime && Boolean(row.hasVat);
    const totalHt = qty * up;
    const buy = qty * upBuy;
    const vat = hasVat ? totalHt * 0.16 : 0;
    const vatBuy = hasVat ? buy * 0.16 : 0;
    const ttc = totalHt + vat;
    const marge = totalHt - buy;
    return { ...row, qty, up, upBuy, hasVat, totalHt, buy, vat, vatBuy, ttc, marge };
  };
  const regimeFromRow = String((row as Record<string, unknown> | null)?.Regime || (row as Record<string, unknown> | null)?.regime || '').trim();
  const regimeFromHeaders = String(
    normalizedCargoHeaders.find((item) => {
      const key = normalizeText(String(item.designation_fr || item.designation_en || ''));
      return key.includes('regime');
    })?.value || ''
  ).trim();
  const isExonerationRegime = normalizeText(regimeFromRow || regimeFromHeaders).includes('exoneration');
  const selectedEditableRows = (() => {
    const selected = new Set(addLibelleSelectedIds.map((id) => String(id)));
    return uniqueEffectiveAddLibelles
      .filter((row) => row.id != null && selected.has(String(row.id)))
      .map((row) => recomputeDetail(row));
  })();
  const grandTotals = quotationDetails.reduce(
    (acc, row) => {
      const computed = recomputeDetail(row);
      return {
        totalHt: acc.totalHt + computed.totalHt,
        vat: acc.vat + computed.vat,
        ttc: acc.ttc + computed.ttc,
        buy: acc.buy + computed.buy,
        vatBuy: acc.vatBuy + computed.vatBuy,
        marge: acc.marge + computed.marge,
      };
    },
    { totalHt: 0, vat: 0, ttc: 0, buy: 0, vatBuy: 0, marge: 0 }
  );
  const grandMarginPercent = grandTotals.totalHt > 0 ? (grandTotals.marge / grandTotals.totalHt) * 100 : 0;
  const deviseFromHeaders = normalizedCargoHeaders.find((item) => {
    const key = String(item.designation_fr || item.designation_en || '').trim().toLowerCase();
    return key.includes('devise') || key.includes('currency');
  })?.value;
  const deviseRaw = String(row?.devise || deviseFromHeaders || '').trim().toUpperCase();
  const deviseCode = deviseRaw.split(/[\s-]/).find(Boolean) || deviseRaw;
  const displayScope = String(row?.Scope || row?.scope || '').trim();
  const currencySymbol =
    deviseCode === 'USD' ? '$'
    : deviseCode === 'EUR' ? 'EUR'
    : deviseCode === 'GBP' ? 'GBP'
    : deviseCode === 'AED' ? 'AED'
    : deviseCode === 'CDF' ? 'CDF'
    : deviseCode || '';
  const marginComment = grandMarginPercent > 25
    ? (isEnglish ? 'Margin > 25%: very high margin, validate competitiveness with client context.' : 'Marge > 25% : marge tres elevee, valider la competitivite selon le contexte client.')
    : grandMarginPercent >= 20
      ? (isEnglish
          ? `Margin between 20% and 25%: good commercial margin.${displayScope ? ` Scope: ${displayScope}.` : ''}`
          : `Marge entre 20% et 25% : bonne marge commerciale.${displayScope ? ` Scope : ${displayScope}.` : ''}`)
      : grandMarginPercent >= 15
        ? (isEnglish ? 'Margin between 15% and 20%: acceptable, but optimization remains possible.' : 'Marge entre 15% et 20% : assez bien, mais optimisation possible.')
        : (isEnglish ? 'Margin below 15%: low margin, review selling price or purchase costs.' : 'Marge en dessous de 15% : marge faible, revoir le prix de vente ou les couts d achat.');
  const marginBadgeClass = grandMarginPercent > 25
    ? 'border-amber-300 bg-amber-50 text-amber-800'
    : grandMarginPercent >= 20
      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
      : grandMarginPercent >= 15
        ? 'border-blue-300 bg-blue-50 text-blue-800'
        : 'border-rose-300 bg-rose-50 text-rose-800';
  const quotationDetailColCount = isEditMode ? 14 : 13;
  const cargoColumns = [0, 1, 2].map((columnIndex) =>
    normalizedCargoHeaders.filter((_, index) => index % 3 === columnIndex)
  );

  if (embedExportPdfInIframe) {
    const activePdfUrl = embedPdfTab === 'avec' ? embedPdfUrlAvec : embedPdfUrlSans;
    const handleEmbedPdfDownload = () => {
      const url = embedPdfTab === 'avec' ? embedPdfUrlAvec : embedPdfUrlSans;
      if (!url) return;
      const fname =
        embedPdfTab === 'sans'
          ? `cotation-${String(row.code || 'preview')}-sans-achats.pdf`
          : `cotation-${String(row.code || 'preview')}-avec-achats.pdf`;
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };
    const embedPdfPanel = (
      <div
        className={
          embedExportPdfInline
            ? 'flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white'
            : 'flex w-[min(calc(100vw-1.5rem),880px)] max-w-full max-h-[min(calc(100dvh-1.5rem),960px)] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl'
        }
        role={embedExportPdfInline ? undefined : 'dialog'}
        aria-modal={embedExportPdfInline ? undefined : true}
        aria-labelledby={embedExportPdfInline ? undefined : 'cotation-pdf-preview-title'}
        onClick={embedExportPdfInline ? undefined : (e) => e.stopPropagation()}
      >
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 ${
            embedExportPdfInline ? 'px-3 py-2' : 'flex-col gap-2 px-3 py-2 sm:px-4 sm:py-3'
          }`}
        >
          {embedExportPdfInline ? (
            <>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => setEmbedPdfTab('sans')}
                  className={`rounded-md px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                    embedPdfTab === 'sans' ? 'bg-rose-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {labels.exportWithoutPurchases}
                </button>
                <button
                  type="button"
                  onClick={() => setEmbedPdfTab('avec')}
                  className={`rounded-md px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                    embedPdfTab === 'avec' ? 'bg-rose-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {labels.exportWithPurchases}
                </button>
              </div>
              {embedInlineToolbarEnd ? (
                <div className="flex shrink-0 items-center gap-2">{embedInlineToolbarEnd}</div>
              ) : null}
            </>
          ) : (
            <>
              <div className="flex w-full flex-wrap items-center justify-between gap-2">
                <h3 id="cotation-pdf-preview-title" className="min-w-0 truncate text-sm font-semibold text-slate-900">
                  {isEnglish ? 'PDF preview' : 'Aperçu PDF'} — {row.code || '-'}
                </h3>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={!activePdfUrl || embedPdfLoading}
                    onClick={handleEmbedPdfDownload}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/35 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 shadow-sm hover:bg-emerald-100 disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Download size={16} />
                    {isEnglish ? 'Download' : 'Télécharger'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
                  >
                    <X size={16} />
                    {isEnglish ? 'Close' : 'Fermer'}
                  </button>
                </div>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setEmbedPdfTab('sans')}
                    className={`rounded-md px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                      embedPdfTab === 'sans' ? 'bg-rose-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {labels.exportWithoutPurchases}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmbedPdfTab('avec')}
                    className={`rounded-md px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                      embedPdfTab === 'avec' ? 'bg-rose-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {labels.exportWithPurchases}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
        <div
          className={`relative min-h-0 flex-1 ${
            embedExportPdfInline ? 'overflow-hidden bg-white' : 'flex flex-col overflow-y-auto bg-slate-100/90 p-2 sm:p-3'
          }`}
        >
          {embedPdfLoading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/90 backdrop-blur-[1px]">
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <Loader2 className="animate-spin" size={22} />
                {isEnglish ? 'Generating previews…' : 'Génération des aperçus…'}
              </div>
            </div>
          )}
          {embedPdfError ? (
            <div className="absolute inset-x-0 top-0 z-10 m-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
              {embedPdfError}
            </div>
          ) : null}
          {activePdfUrl ? (
            <iframe
              key={embedPdfTab}
              title={
                embedPdfTab === 'avec'
                  ? isEnglish
                    ? 'Quotation PDF (with purchases)'
                    : 'PDF cotation (avec achats)'
                  : isEnglish
                    ? 'Quotation PDF (without purchases)'
                    : 'PDF cotation (sans achats)'
              }
              src={`${activePdfUrl}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
              className={
                embedExportPdfInline
                  ? 'absolute inset-0 h-full w-full border-0 bg-white'
                  : 'w-full flex-1 rounded-lg border border-slate-300 bg-white shadow-inner min-h-[max(20rem,min(65vh,calc(100dvh-11rem)))]'
              }
            />
          ) : null}
        </div>
      </div>
    );

    if (embedExportPdfInline) {
      return embedPdfPanel;
    }

    return (
      <div
        className={`fixed inset-0 flex items-center justify-center bg-black/55 p-3 sm:p-5 ${overlayZClass}`}
        role="presentation"
        onClick={onClose}
      >
        {embedPdfPanel}
      </div>
    );
  }

  return (
    <div className={`fixed inset-0 bg-black/60 ${overlayZClass}`}>
      <div className="flex h-full w-full flex-col bg-white">
        <div className="border-b border-slate-700 bg-slate-900 px-5 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h3 className="text-base font-semibold text-slate-100">
                {`${mode === 'edit' ? 'Edition cotation' : 'Cotation'} : ${row.code || '-'}`}
              </h3>
              {!templateMode && (
                <button
                  type="button"
                  onClick={onRefreshAllData}
                  className="inline-flex items-center rounded border border-slate-500 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700"
                  title={isEnglish ? 'Refresh all data' : 'Actualiser toutes les données'}
                >
                  <RefreshCw size={13} />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={onDuplicateCotation}
              disabled={!onDuplicateCotation || duplicatingCotation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-400 bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:border-slate-600 disabled:bg-slate-700 disabled:text-slate-300"
            >
              <FileText size={14} />
              Duplicate
            </button>
            {effectiveCanValidateCotation && (
              <button
                type="button"
                onClick={onValidateCotation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400 bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-violet-500 hover:to-indigo-500"
              >
                <Check size={14} />
                Valider
              </button>
            )}
            {effectiveShowWonAction && (
              <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500 bg-gradient-to-r from-emerald-600 to-green-500 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-emerald-500 hover:to-green-400">
                <Check size={14} />
                Won
              </button>
            )}
            {effectiveShowRejectAction && normalizedStatus !== normalizeStatusKey('draft') && (
              <button
                type="button"
                onClick={onOpenRejectSidebar}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500 bg-gradient-to-r from-rose-600 to-red-500 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-rose-500 hover:to-red-400"
              >
                <X size={14} />
                Reject
              </button>
            )}
            {effectiveCanShowRejectHistory && (
              <button
                type="button"
                onClick={onOpenRejectHistory}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500 bg-gradient-to-r from-amber-600 to-orange-500 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-amber-500 hover:to-orange-400"
              >
                <FileText size={14} />
                Historique des rejets
              </button>
            )}
            {!templateMode && !isAwaitingValidationStatus && (
              <button
                type="button"
                onClick={onSubmitCotation}
                disabled={!effectiveCanSubmitCotation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-400 bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:border-slate-600 disabled:bg-slate-700 disabled:text-slate-300"
              >
                {labels.submit}
              </button>
            )}
            {!templateMode && (
            <details className="relative">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg border border-emerald-500 bg-gradient-to-r from-emerald-600 to-green-500 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-emerald-500 hover:to-green-400">
                {labels.export}
                <ChevronDown size={12} />
              </summary>
              <div className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-md border border-slate-700 bg-slate-900 shadow-lg">
                <button
                  type="button"
                  disabled={printingWithPurchases || printingWithoutPurchases}
                  onClick={() => {
                    void handlePrintWithPurchases();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  {printingWithPurchases ? <Loader2 size={14} className="shrink-0 animate-spin" aria-hidden /> : null}
                  {labels.exportWithPurchases}
                </button>
                <button
                  type="button"
                  disabled={printingWithPurchases || printingWithoutPurchases}
                  onClick={() => {
                    void handlePrintWithoutPurchases();
                  }}
                  className="flex w-full items-center gap-2 border-t border-slate-700 px-3 py-2 text-left text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  {printingWithoutPurchases ? <Loader2 size={14} className="shrink-0 animate-spin" aria-hidden /> : null}
                  {labels.exportWithoutPurchases}
                </button>
              </div>
            </details>
            )}
            <button type="button" onClick={onClose} className="rounded p-1 text-slate-100 hover:bg-slate-700">
              <X size={18} />
            </button>
            </div>
          </div>
        </div>
        <div className={`grid flex-1 min-h-0 grid-cols-1 ${isLeftPanelHidden ? 'md:grid-cols-1' : 'md:grid-cols-5'}`}>
          {!isLeftPanelHidden && (
          <div className="relative overflow-y-auto border-r border-slate-700 bg-slate-900 p-5 md:col-span-1">
            <div className="flex min-h-full flex-col">
            <button
              type="button"
              onClick={() => setIsLeftPanelHidden(true)}
              className="absolute right-2 top-2 rounded border border-slate-500 bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-700"
              title="Masquer le panneau gauche"
            >
              ◀
            </button>
            <h3 className="mb-3 text-base font-bold uppercase tracking-wide text-slate-100">Demande de cotation</h3>
            <div className="rounded-md border border-slate-700 bg-slate-800 text-[11px]">
              <div className="flex items-center justify-between border-b border-slate-700 px-2 py-1.5">
                <span className="font-semibold text-slate-100">Informations cotation</span>
                {!templateMode && (
                <button
                  type="button"
                  onClick={onEditInformation}
                  className="inline-flex items-center rounded border border-indigo-400 bg-indigo-900/40 p-1 text-indigo-100 hover:bg-indigo-900/60 disabled:cursor-not-allowed disabled:border-slate-600 disabled:bg-slate-700 disabled:text-slate-300"
                  disabled={isEditMode}
                >
                  <ClipboardEdit size={12} />
                </button>
                )}
              </div>
              <table className="w-full table-fixed text-[10px]">
                <tbody>
                  {infoRows.map(([label, value]) => (
                    <tr key={label} className="border-b border-slate-700 align-top last:border-b-0">
                      <td className="w-[45%] px-2 py-1.5 font-semibold text-slate-200">{label}</td>
                      <td className="w-[55%] break-all px-2 py-1.5 text-slate-300">
                        {label === 'Statut' ? (
                          <span className={`inline-flex max-w-full whitespace-normal break-words rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass}`}>
                            {value}
                          </span>
                        ) : templateMode ? (
                          (label === 'Service' || label === 'Mouvement' || label === 'Langue' || label === 'Region' || label === 'Mode transport')
                            ? value
                            : templateMask
                        ) : value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!templateMode && (
            <details className="mt-4 rounded-md border border-slate-700 bg-slate-800 text-xs">
              <summary className="cursor-pointer px-3 py-2.5 font-semibold text-slate-100">
                Documents du dossier ({documents.length})
              </summary>
              <div className="max-h-64 space-y-2 overflow-auto border-t border-slate-700 px-3 py-2.5">
                {documents.length === 0 ? (
                  <div className="text-xs text-slate-400">Aucun document</div>
                ) : (
                  documents.map((docPath) => (
                    <button
                      key={docPath}
                      type="button"
                      className="block w-full truncate rounded px-1 py-0.5 text-left text-slate-300 hover:bg-slate-700 hover:text-slate-100"
                      title={getFileDisplayName(docPath)}
                      onClick={() => onOpenDocumentViewer?.(docPath)}
                    >
                      {getFileDisplayName(docPath)}
                    </button>
                  ))
                )}
                <div className="border-t border-slate-700 pt-2">
                  <label className="inline-flex cursor-pointer items-center rounded border border-indigo-400 bg-indigo-900/40 px-2 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-900/60">
                    {addingDocuments ? 'Ajout en cours...' : 'Ajouter des documents'}
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      disabled={addingDocuments}
                      onChange={(e) => {
                        const incoming = Array.from(e.target.files || []);
                        if (incoming.length > 0) onAddDocuments?.(incoming);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            </details>
            )}
            </div>
          </div>
          )}
          <div className={`overflow-y-auto p-0 ${isLeftPanelHidden ? 'md:col-span-1' : 'md:col-span-4'}`}>
            <div ref={printContentRef} data-print-root="true" className="w-full bg-white px-2 py-1.5 md:px-3 md:py-2">
              {isLeftPanelHidden && (
                <button
                  type="button"
                  data-print-hide="true"
                  onClick={() => setIsLeftPanelHidden(false)}
                  className="mb-2 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  title="Afficher le panneau gauche"
                >
                  ▶ Afficher infos
                </button>
              )}
              <div data-print-logo-wrap="true" className="mb-2">
                <img src={logo2} alt="Shipping GL" className="md:h-20 md:w-30" />
              </div>
              <div className="border-2 border-slate-800 px-3 py-1.5 text-center">
                {templateMode && isEditMode && !templateReadOnly && onTemplateCodeChange ? (
                  <div className="inline-flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[18px] font-extrabold tracking-wide text-slate-900 md:text-[21px]">
                      {templateCodeParts.prefix}
                    </span>
                    <span className="text-[20px] font-extrabold tracking-wide text-slate-900 md:text-[25px]">-</span>
                    <input
                      type="text"
                      value={templateCodeParts.suffix}
                      onChange={(e) => {
                        const custom = String(e.target.value || '').trim();
                        onTemplateCodeChange(custom ? `${templateCodeParts.prefix}-${custom}` : templateCodeParts.prefix);
                      }}
                      placeholder="Saisir nom template"
                      className="min-w-[260px] rounded border border-slate-300 px-2 py-1 text-center text-[14px] font-bold text-slate-900 md:text-[16px]"
                    />
                  </div>
                ) : (
                  <span className="text-[20px] font-extrabold tracking-wide text-slate-900 md:text-[25px]">
                    {templateMode ? (row.code || '-') : `COTATION   #${row.code || '-'} `}
                  </span>
                )}
              </div>
              <div className="mt-1 h-1.5 w-full bg-rose-500" />
              <div className="mt-2 grid grid-cols-1 gap-2 text-xs leading-snug text-slate-800 md:grid-cols-2 md:gap-3">
                <div className="grid grid-cols-[76px_1fr] gap-x-1.5 gap-y-1.5">
                  {(templateMode || displayClientName) && (
                    <>
                      <span className="shrink-0 text-slate-500">{labels.client}</span>
                      <span className="min-w-0 break-words font-semibold text-slate-900">{templateMode ? templateMask : displayClientName}</span>
                    </>
                  )}
                  {(isEditMode || displayPocName) && (
                    <>
                      <span className="shrink-0 text-slate-500">POC :</span>
                      <div className="min-w-0">
                        {isEditMode && pocOptions.length > 0 && !templateMode ? (
                          <select
                            className="w-full max-w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-medium text-slate-800"
                            value={selectedPocId ?? ''}
                            onChange={(e) => onSelectPoc(Number(e.target.value))}
                          >
                            {pocOptions.map((poc) => (
                              <option key={poc.id} value={poc.id}>
                                {poc.nom_complet || '—'}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-700">{templateMode ? templateMask : displayPocName}</span>
                        )}
                      </div>
                    </>
                  )}
                  {(templateMode || displayPocPhone) && (
                    <>
                      <span className="shrink-0 text-slate-500">POC phone :</span>
                      <span className="min-w-0 break-words text-slate-700">{templateMode ? templateMask : displayPocPhone}</span>
                    </>
                  )}
                  {(templateMode || displayPocEmail) && (
                    <>
                      <span className="shrink-0 text-slate-500">POC email :</span>
                      <span className="min-w-0 break-words text-slate-700">{templateMode ? templateMask : displayPocEmail}</span>
                    </>
                  )}
                </div>
                <div className="grid grid-cols-[76px_1fr] gap-x-1.5 gap-y-1.5">
                  <span className="shrink-0 text-slate-500">Date :</span>
                  <span className="min-w-0 break-words text-right font-medium text-slate-900">
                    {templateMode ? templateMask : (row.created_at ? new Date(row.created_at).toLocaleDateString(isEnglish ? 'en-US' : 'fr-FR') : '—')}
                  </span>
                  <span className="shrink-0 text-slate-500">{`${labels.validity} :`}</span>
                  <span className="min-w-0 break-words text-right font-medium text-slate-900">{`${row.validité || '—'} jours`}</span>
                  <span className="shrink-0 text-slate-500">{`${labels.preparedBy}`}</span>
                  <span className="min-w-0 break-words text-right font-medium text-slate-900">
                    {templateMode ? templateMask : getPreparedByLabel(row.gestionnaire_cotation)}
                  </span>
                  <span className="shrink-0 text-slate-500">Email :</span>
                  <span className="min-w-0 break-words text-right font-medium text-slate-900">{templateMode ? templateMask : (row.gestionnaire_cotation || '—')}</span>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                <div className="rounded border border-slate-300 bg-slate-100 px-2 py-1 text-xs text-slate-900">
                  <span className="font-bold">{labels.scope} : </span>
                  {isEditMode && !templateMode ? (
                    <input
                      type="text"
                      value={displayScope}
                      onChange={(e) => onPatchScope?.(e.target.value)}
                      placeholder={isEnglish ? 'Enter scope' : 'Saisir scope'}
                      className="ml-1 w-[78%] rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs text-slate-900"
                    />
                  ) : (
                    <span>{templateMode ? templateMask : (displayScope || '—')}</span>
                  )}
                </div>
                <div className="rounded border border-slate-300 bg-slate-100 px-2 py-1 text-xs text-slate-900 md:text-right">
                  <span className="font-bold">{labels.service} : </span>
                  <span>{templateMode ? templateMask : (row.service_vendu || '—')}</span>
                </div>
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                <div className="flex items-center justify-between bg-slate-200 px-2 py-1 text-xs font-bold text-slate-800">
                  <span className="inline-flex items-center gap-1">
                    {labels.cargoDetails}
                    {refreshingCargoHeaders && <Loader2 size={12} className="animate-spin" />}
                  </span>
                  <div className="inline-flex items-center gap-1">
                    {isEditMode && !savingCotation && (
                      <>
                        <button
                          type="button"
                          onClick={onOpenCbmCalculator}
                          className="inline-flex items-center rounded border border-indigo-400 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          title={
                            shouldLinkCbmToCargoHeaders
                              ? (isEnglish ? 'CBM linked to Airfreight headers' : 'CBM lie aux headers Airfreight')
                              : isOceanFreightService
                                ? (isEnglish ? 'Oceanfreight: modal available, header binding pending' : 'Oceanfreight : modal disponible, liaison headers a venir')
                                : undefined
                          }
                        >
                          {labels.calculateCbm}
                        </button>
                        <button
                          type="button"
                          onClick={onRefreshCargoHeaders}
                          className="inline-flex items-center gap-1 rounded border border-slate-400 bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-white"
                          title={isEnglish ? 'Refresh headers' : 'Actualiser les headers'}
                        >
                          {refreshingCargoHeaders ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {normalizedCargoHeaders.length === 0 ? (
                  <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-slate-500">
                    {labels.noHeaderForService}
                  </div>
                ) : (
                <div className="grid grid-cols-1 gap-x-4 gap-y-2 text-xs text-slate-900 md:grid-cols-3">
                  {cargoColumns.map((column, columnIndex) => (
                    <div key={`cargo-col-${columnIndex}`} className="space-y-0.5">
                      {column.map((item) => {
                        const absoluteIndex = normalizedCargoHeaders.findIndex((entry) => entry === item);
                        const normalizedLabel = String(item.designation_fr || '').toLowerCase();
                        const isCbmBeneficiary =
                          shouldLinkCbmToCargoHeaders &&
                          hasCbmOption &&
                          (
                            normalizedLabel.includes('volume') ||
                            normalizedLabel.includes('poids net') ||
                            normalizedLabel.includes('poids brut')
                          );
                        return (
                          <div key={`${item.id ?? absoluteIndex}-${item.designation_fr}`} className="grid grid-cols-[140px_1fr] gap-2">
                            <span className="font-semibold">
                              {isEnglish ? item.designation_en || item.designation_fr : item.designation_fr}
                              {isCbmBeneficiary && (
                                <span className="ml-1 rounded bg-indigo-100 px-1 py-[1px] text-[10px] font-semibold text-indigo-700">
                                  CBM
                                </span>
                              )}
                            </span>
                            {isEditMode ? (
                              item.option === 'calcul cbm' ? (
                                <button
                                  type="button"
                                  onClick={onOpenCbmCalculator}
                                  className="inline-flex w-full items-center justify-center rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                                >
                                  {labels.openCbm}
                                </button>
                              ) :
                              item.type_du_champs === 'Liste' ? (
                                (() => {
                                  const isCbmAutoManagedHeader = hasAppliedCbmValues && isCbmManagedHeader(item);
                                  return (
                                <select
                                  value={resolveCargoHeaderValue(item)}
                                  onChange={(e) => onChangeCargoHeaderValue?.(absoluteIndex, e.target.value)}
                                  className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs text-slate-800"
                                  disabled={isCbmAutoManagedHeader}
                                >
                                  <option value="">{labels.select}</option>
                                  {(item.option === 'list_terminaux' ? filteredCargoTerminalValues : getHeaderOptionValues(item.option)).map((optionValue) => (
                                    <option key={optionValue} value={optionValue}>{optionValue}</option>
                                  ))}
                                </select>
                                  );
                                })()
                              ) : (
                                (() => {
                                  const isCifReadOnly = item.option === 'calcul CIF (valeur FOB+Assurance+fret)';
                                  const isCbmAutoManagedHeader = hasAppliedCbmValues && isCbmManagedHeader(item);
                                  return (
                                <input
                                  type={item.type_du_champs === 'entier' ? 'number' : 'text'}
                                  value={resolveCargoHeaderValue(item)}
                                  onChange={(e) => onChangeCargoHeaderValue?.(absoluteIndex, e.target.value)}
                                  className="w-full rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-800"
                                  readOnly={isCifReadOnly}
                                  disabled={isCifReadOnly || isCbmAutoManagedHeader}
                                  placeholder={
                                    item.option === 'calcul CIF (valeur FOB+Assurance+fret)'
                                      ? 'FOB+Assurance+Fret'
                                      : labels.enterValue
                                  }
                                />
                                  );
                                })()
                              )
                            ) : (
                              <span>{resolveCargoHeaderValue(item) || '—'}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
                )}

                <div data-export-quotation-wrap="true" className="mt-3 overflow-x-auto border border-slate-200">
                  <table data-export-quotation-table="true" className="w-full min-w-full table-fixed border-collapse text-xs text-slate-800 [&_td]:align-middle [&_th]:align-middle">
                    {isEditMode ? (
                      <colgroup>
                        <col style={{ width: '21%' }} />
                        <col style={{ width: '5%' }} />
                        <col style={{ width: '4%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '7%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '3%' }} />
                      </colgroup>
                    ) : (
                      <colgroup>
                        <col style={{ width: '24%' }} />
                        <col style={{ width: '5%' }} />
                        <col style={{ width: '4%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '6%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '7%' }} />
                        <col style={{ width: '6%' }} />
                      </colgroup>
                    )}
                    <thead>
                      <tr className="bg-slate-200 font-bold">
                        <th className="px-2 py-1 text-left">{labels.quotationDetails}</th>
                        <th className="px-1 py-1 text-left">{labels.unit}</th>
                        <th className="px-1 py-1 text-right">{labels.qty}</th>
                        <th className="px-1 py-1 text-right">{isEnglish ? 'U.P' : 'P.U'}</th>
                        <th className="px-1 py-1 text-right">Total HT</th>
                        <th className="px-1 py-1 text-right">{isEnglish ? 'VAT 16%' : 'TVA 16%'}</th>
                        <th className="px-1 py-1 text-right">TTC</th>
                        <th className="bg-slate-200 px-1 py-1 text-right">UP Buy</th>
                        <th className="bg-slate-200 px-1 py-1 text-right">Buy</th>
                        <th className="bg-slate-200 px-1 py-1 text-right">{isEnglish ? 'VAT 16%' : 'TVA 16%'}</th>
                        <th className="bg-slate-200 px-1 py-1 text-right">TTC Achat</th>
                        <th className="bg-slate-200 px-1 py-1 text-right">Marge</th>
                        <th className="bg-slate-200 px-1 py-1 text-right">%</th>
                        {isEditMode && (
                          <th className="bg-slate-200 px-1 py-1 text-center">
                            <button
                              type="button"
                              onClick={() => onRemoveAllQuotationDetails?.()}
                              className="inline-flex rounded p-0.5 text-black hover:bg-slate-300/60"
                              title={isEnglish ? 'Remove all lines' : 'Retirer tous les libellés'}
                            >
                              <Trash2 size={14} strokeWidth={2.25} />
                            </button>
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {loadingQuotationDetails ? (
                        <tr>
                          <td colSpan={quotationDetailColCount} className="px-2 py-4 text-center text-slate-500">
                            <span className="inline-flex items-center gap-2">
                              <Loader2 size={14} className="animate-spin" />
                              {isEnglish ? 'Loading details...' : 'Chargement des details...'}
                            </span>
                          </td>
                        </tr>
                      ) : Object.keys(groupedQuotationDetails).length === 0 ? (
                        <tr>
                          <td colSpan={quotationDetailColCount} className="px-2 py-3 text-center text-slate-500">
                            {labels.noLabelFound}
                          </td>
                        </tr>
                      ) : (
                        orderedGroupedQuotationEntries.map(([category, rows]) => {
                          const totals = rows.reduce(
                            (acc, row) => {
                              const computed = recomputeDetail(row);
                              return {
                                totalHt: acc.totalHt + computed.totalHt,
                                vat: acc.vat + computed.vat,
                                ttc: acc.ttc + computed.ttc,
                                buy: acc.buy + computed.buy,
                                vatBuy: acc.vatBuy + computed.vatBuy,
                                marge: acc.marge + computed.marge,
                                ttcBuy: acc.ttcBuy + computed.buy + computed.vatBuy,
                              };
                            },
                            { totalHt: 0, vat: 0, ttc: 0, buy: 0, vatBuy: 0, marge: 0, ttcBuy: 0 }
                          );
                          return (
                            <Fragment key={`grp-${category}`}>
                              <tr key={`cat-${category}`} className="font-semibold" data-export-cotation-cat-row>
                                <td colSpan={7} className="px-2 py-1">
                                  {isEditMode ? (
                                    <button
                                      type="button"
                                      onClick={() => setCollapsedCategories((prev) => ({ ...prev, [category]: !prev[category] }))}
                                      className="inline-flex items-center gap-1"
                                    >
                                      <ChevronDown size={12} className={collapsedCategories[category] ? '-rotate-90' : ''} />
                                      {isEnglish ? rows[0]?.category_en || category : category}
                                    </button>
                                  ) : (
                                    <span>{isEnglish ? rows[0]?.category_en || category : category}</span>
                                  )}
                                </td>
                                <td className="bg-slate-200 px-2 py-1 text-right" />
                                <td className="bg-slate-200 px-2 py-1 text-right" />
                                <td className="bg-slate-200 px-2 py-1 text-right" />
                                <td className="bg-slate-200 px-2 py-1 text-right" />
                                <td className="px-2 py-1 text-right" />
                                <td className="px-2 py-1 text-right" />
                                {isEditMode && <td className="px-1 py-1 text-right" />}
                              </tr>
                              {(!isEditMode || !collapsedCategories[category]) && rows.map((row) => {
                                const computed = recomputeDetail(row);
                                const detailIndex = quotationDetails.findIndex((item) => item === row);
                                const marginPercent = computed.totalHt > 0 ? (computed.marge / computed.totalHt) * 100 : 0;
                                const ttcBuy = computed.buy + computed.vatBuy;
                                return (
                                <tr
                                  key={`line-${category}-${row.id ?? row.designation}`}
                                  onContextMenu={(e) => {
                                    if (!isEditMode) return;
                                    e.preventDefault();
                                    setLineContextMenu({ x: e.clientX, y: e.clientY, index: detailIndex, category });
                                  }}
                                >
                                  <td className="px-2 py-1">{isEnglish ? row.designation_en || row.designation : row.designation}</td>
                                  <td className="px-1 py-1">
                                    {(row.uomSymbol || uomSymbolByUom[String(row.unit || '').trim().toLowerCase()] || row.unit || '-')}
                                  </td>
                                  <td className="px-1 py-1 text-right">
                                    {isEditMode ? (
                                      <input
                                        value={String(row.qty ?? 0)}
                                        onChange={(e) => onChangeQuotationDetailValue?.(quotationDetails.findIndex((item) => item === row), 'qty', e.target.value)}
                                        className="w-full rounded border border-slate-300 px-1 py-0.5 text-right text-[10px]"
                                      />
                                    ) : formatAmount(row.qty)}
                                  </td>
                                  <td className="px-2 py-1 text-right">
                                    {isEditMode ? (
                                      <input
                                        value={String(row.up ?? 0)}
                                        onChange={(e) => onChangeQuotationDetailValue?.(quotationDetails.findIndex((item) => item === row), 'up', e.target.value)}
                                        className="w-full rounded border border-slate-300 px-1 py-0.5 text-right text-[11px]"
                                      />
                                    ) : formatAmount(row.up)}
                                  </td>
                                  <td className="px-2 py-1 text-right">
                                    {formatAmount(computed.totalHt)}
                                  </td>
                                  <td className="px-1 py-1 text-right">
                                    <div className="inline-flex items-center justify-end gap-1">
                                      <span>{formatAmount(computed.vat)}</span>
                                      {isEditMode && (
                                        <button
                                          type="button"
                                          onClick={() => !isExonerationRegime && onToggleQuotationDetailVat?.(detailIndex)}
                                          disabled={isExonerationRegime}
                                          className={`relative inline-flex h-3.5 w-7 items-center rounded-full transition-colors ${
                                            computed.hasVat ? 'bg-emerald-500' : 'bg-slate-300'
                                          } ${isExonerationRegime ? 'cursor-not-allowed opacity-60' : ''}`}
                                          title={isExonerationRegime ? 'TVA désactivée (Régime Exonération)' : (computed.hasVat ? 'TVA active' : 'TVA inactive')}
                                        >
                                          <span className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white transition-transform ${computed.hasVat ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-1 py-1 text-right font-bold">{formatAmount(computed.ttc)}</td>
                                  <td className="bg-slate-200 px-2 py-1 text-right">
                                    {isEditMode ? (
                                      <input
                                        value={String(row.upBuy ?? 0)}
                                        onChange={(e) => onChangeQuotationDetailValue?.(quotationDetails.findIndex((item) => item === row), 'upBuy', e.target.value)}
                                        className="w-full rounded border border-slate-300 px-1 py-0.5 text-right text-[11px]"
                                      />
                                    ) : formatAmount(row.upBuy)}
                                  </td>
                                  <td className="bg-slate-200 px-2 py-1 text-right">
                                    {formatAmount(computed.buy)}
                                  </td>
                                  <td className="bg-slate-200 px-2 py-1 text-right">
                                    {formatAmount(computed.vatBuy)}
                                  </td>
                                  <td className="bg-slate-200 px-2 py-1 text-right font-bold">{formatAmount(ttcBuy)}</td>
                                  <td className="px-2 py-1 text-right">
                                    {formatAmount(computed.marge)}
                                  </td>
                                  <td className="px-2 py-1 text-right">
                                    {formatPercent(marginPercent)}
                                  </td>
                                  {isEditMode && (
                                    <td className="bg-slate-100 px-1 py-1 text-center">
                                      <button
                                        type="button"
                                        onClick={() => onRemoveQuotationDetailLine?.(detailIndex)}
                                        className="inline-flex rounded border border-rose-300 p-1 text-rose-700 hover:bg-rose-50"
                                        title={isEnglish ? 'Remove line' : 'Retirer la ligne'}
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </td>
                                  )}
                                </tr>
                                );
                              })}
                              {(!isEditMode || !collapsedCategories[category]) && (
                              <tr key={`subtotal-${category}`} className="bg-slate-300 font-bold" data-export-cotation-subtotal-row>
                                <td colSpan={3} className="px-2 py-1 text-right">{labels.subtotal}</td>
                                <td className="px-2 py-1 text-right" />
                                <td className="px-2 py-1 text-right">{formatAmount(totals.totalHt)}</td>
                                <td className="px-2 py-1 text-right">{formatAmount(totals.vat)}</td>
                                <td className="px-2 py-1 text-right">{formatAmount(totals.ttc)}</td>
                                <td className="px-2 py-1 text-right" />
                                <td className="px-2 py-1 text-right">{formatAmount(totals.buy)}</td>
                                <td className="px-2 py-1 text-right">{formatAmount(totals.vatBuy)}</td>
                                <td className="px-2 py-1 text-right">{formatAmount(totals.ttcBuy)}</td>
                                <td className="px-2 py-1 text-right">
                                  {formatAmount(totals.marge)}
                                </td>
                                <td className="px-2 py-1 text-right">
                                  {formatPercent(totals.totalHt > 0 ? (totals.marge / totals.totalHt) * 100 : 0)}
                                </td>
                                {isEditMode && <td className="bg-slate-200 px-1 py-1 text-right" />}
                              </tr>
                              )}
                            </Fragment>
                          );
                        })
                      )}
                      {Object.keys(groupedQuotationDetails).length > 0 && !loadingQuotationDetails && (
                        <>
                        <tr className="bg-black font-bold text-white" data-export-cotation-grand-row>
                          <td colSpan={3} className="px-2 py-2 text-right text-sm">
                            {isEnglish ? 'Grand total' : 'TOTAL'}
                            {currencySymbol ? ` (${currencySymbol})` : ''}
                          </td>
                          <td className="px-2 py-1 text-right" />
                          <td className="px-2 py-2 text-right text-sm">{formatAmount(grandTotals.totalHt)}</td>
                          <td className="px-2 py-2 text-right text-sm">{formatAmount(grandTotals.vat)}</td>
                          <td className="bg-slate-800 px-2 py-2 text-right text-sm">{formatAmount(grandTotals.ttc)}</td>
                          <td className="px-2 py-1 text-right" />
                          <td className="px-2 py-2 text-right text-sm">{formatAmount(grandTotals.buy)}</td>
                          <td className="px-2 py-2 text-right text-sm">{formatAmount(grandTotals.vatBuy)}</td>
                          <td className="px-2 py-2 text-right text-sm">{formatAmount(grandTotals.buy + grandTotals.vatBuy)}</td>
                          <td className="bg-slate-800 px-2 py-2 text-right text-sm">
                            {formatAmount(grandTotals.marge)}
                          </td>
                          <td className="px-2 py-2 text-right text-sm">
                            {formatPercent(grandMarginPercent)}
                          </td>
                          {isEditMode && <td className="px-1 py-1 text-right" />}
                        </tr>
                        {isEditMode && (
                          <tr className="bg-slate-100">
                            <td colSpan={quotationDetailColCount} className="px-3 py-2">
                              <div className="flex justify-end">
                                <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] italic font-medium ${marginBadgeClass}`}>
                                  {marginComment}
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
                {isEditMode && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      data-print-hide="true"
                      onClick={onOpenAddLibellesModal}
                      className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Plus size={12} />
                      {isEnglish ? 'Add labels' : 'Ajouter libellé'}
                    </button>
                  </div>
                )}

                <div ref={printNotesRef} data-print-notes="true" className="mt-2 border border-slate-500">
                  <div className="grid grid-cols-2">
                    <div className="border-b border-r border-slate-500 px-2 py-1 text-center font-bold">{labels.notes}</div>
                    <div className="flex items-center justify-end px-2 py-1">
                      {isEditMode && (
                        <button
                          type="button"
                          data-print-hide="true"
                          onClick={onOpenAddNotesModal}
                          className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          title={isEnglish ? 'Add notes' : 'Ajouter des notes'}
                        >
                          <Plus size={12} />
                          {isEnglish ? 'Add notes' : 'Ajouter notes'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div data-print-notes-body="true" className="min-h-[120px] px-2 py-1 text-[11px] leading-snug text-slate-900">
                    {noteTypeDisplayOrder.length === 0 ? (
                      <p className="text-slate-500">{isEnglish ? 'No notes selected.' : 'Aucune note sélectionnée.'}</p>
                    ) : (
                      noteTypeDisplayOrder.map((typeName) => {
                        const selectedNotes = selectedNotesByType.get(typeName) || [];
                        const availableNotes = availableNotesByType[typeName] || [];
                        const notesForType =
                          typeName.toLowerCase() === 'exclusions'
                            ? (selectedNotes.length > 0 ? selectedNotes : availableNotes)
                            : selectedNotes;
                        return (
                          <div key={`note-section-${typeName}`} className="mb-1">
                            <p className="font-bold">{typeName}</p>
                            {notesForType.length === 0 ? (
                              <p className="text-slate-400">-</p>
                            ) : (
                              <ul className="space-y-1">
                                {notesForType.map((item) => (
                                  <li key={`note-${typeName}-${item}`} className="flex items-center gap-2">
                                    <span>- {item}</span>
                                    {isEditMode && (
                                      <button
                                        type="button"
                                        data-print-hide="true"
                                        onClick={() => onRemoveNote?.(typeName, item)}
                                        className="inline-flex items-center rounded border border-rose-300 bg-rose-50 p-0.5 text-rose-700 hover:bg-rose-100"
                                        title={isEnglish ? 'Remove note' : 'Retirer note'}
                                      >
                                        <Trash2 size={9} strokeWidth={2.2} />
                                      </button>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        {templateMode && onDuplicateCotation ? (
          <div className="flex justify-end gap-2 border-t border-slate-700 bg-slate-900 px-4 py-3">
            {templateMode && templateReadOnly && onEnableTemplateEdit && effectiveCanUpdateCotation && (
              <button
                type="button"
                onClick={onEnableTemplateEdit}
                className="inline-flex items-center rounded-md border border-amber-400 bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-amber-400 hover:to-orange-400"
              >
                Mettre à jour
              </button>
            )}
            <button
              type="button"
              onClick={onSaveCotation}
              disabled={savingCotation || templateReadOnly || !effectiveCanUpdateCotation || !onSaveCotation}
              className="inline-flex items-center rounded-md border border-emerald-500 bg-gradient-to-r from-emerald-600 to-green-500 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-emerald-500 hover:to-green-400 disabled:cursor-not-allowed disabled:border-slate-600 disabled:bg-slate-700 disabled:text-slate-300"
            >
              {savingCotation ? 'Sauvegarde...' : (templateMode ? 'Sauvegarder template' : 'Sauvegarder')}
            </button>
          </div>
        ) : effectiveShowPrimaryCotationActions && (
          <div className="flex justify-end gap-2 border-t border-slate-700 bg-slate-900 px-4 py-3">
            <button
              type="button"
              onClick={onActivateEdit}
              disabled={!effectiveCanUpdateCotation}
              className="inline-flex items-center rounded-md border border-indigo-400 bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-indigo-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:border-slate-600 disabled:bg-slate-700 disabled:text-slate-300"
            >
              Mettre a jour
            </button>
            <button
              type="button"
              onClick={onSaveCotation}
              disabled={savingCotation || !effectiveCanUpdateCotation}
              className="inline-flex items-center rounded-md border border-emerald-500 bg-gradient-to-r from-emerald-600 to-green-500 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-emerald-500 hover:to-green-400 disabled:cursor-not-allowed disabled:border-slate-600 disabled:bg-slate-700 disabled:text-slate-300"
            >
              {savingCotation ? (
                <>
                  <Loader2 size={14} className="mr-1 animate-spin" />
                  Sauvegarde...
                </>
              ) : (
                'Sauvegarder'
              )}
            </button>
          </div>
        )}
      </div>
      {showAddLibellesModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-4xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-900">Ajouter des libellés dans la cotation</h3>
              <button
                type="button"
                onClick={() => {
                  setEditedAddLibellesById({});
                  setCustomAddLibelles([]);
                  onCloseAddLibellesModal?.();
                }}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-4">
              {loadingAddLibelles ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  <span className="inline-flex items-center gap-2"><Loader2 size={14} className="animate-spin" />Chargement des libellés...</span>
                </div>
              ) : Object.keys(groupedAddLibelleOptions).length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  Aucun libellé disponible.
                </div>
              ) : (
                <div className="space-y-3">
                  {orderedGroupedAddLibelleEntries.map(([category, rows]) => (
                    <div key={`add-cat-${category}`} className="rounded border border-slate-200">
                      {(() => {
                        const selectableIds = rows
                          .filter((row) => row.id != null && !existingLibelleIds.has(String(row.id)))
                          .map((row) => String(row.id));
                        const selectedSet = new Set(addLibelleSelectedIds.map((id) => String(id)));
                        const allChecked = selectableIds.length > 0 && selectableIds.every((id) => selectedSet.has(id));
                        const someChecked = selectableIds.some((id) => selectedSet.has(id));
                        return (
                          <div className="flex items-center justify-between gap-2 bg-slate-100 px-3 py-1.5">
                            <button
                              type="button"
                              onClick={() => setCollapsedAddCategories((prev) => ({ ...prev, [category]: !prev[category] }))}
                              className="flex min-w-0 items-center gap-1 text-left text-xs font-semibold text-slate-800"
                            >
                              <ChevronDown size={12} className={collapsedAddCategories[category] ? '-rotate-90' : ''} />
                              <span className="truncate">{category}</span>
                            </button>
                            <button
                              type="button"
                              disabled={selectableIds.length === 0}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                const shouldSelectAll = !allChecked;
                                selectableIds.forEach((id) => {
                                  const hasId = selectedSet.has(id);
                                  if ((shouldSelectAll && !hasId) || (!shouldSelectAll && hasId)) {
                                    onToggleAddLibelleSelection?.(id);
                                  }
                                });
                              }}
                              className="rounded border border-indigo-300 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:border-slate-500 disabled:bg-slate-200 disabled:text-slate-500"
                            >
                              {allChecked ? (isEnglish ? 'Unselect all' : 'Tout désélectionner') : (isEnglish ? 'Select all' : 'Tout sélectionner')}
                              {someChecked && !allChecked ? ` (${isEnglish ? 'partiel' : 'partiel'})` : ''}
                            </button>
                          </div>
                        );
                      })()}
                      {!collapsedAddCategories[category] && (
                      <div className="space-y-1 p-2">
                        {rows.map((row) => {
                          const idKey = String(row.id ?? '');
                          const disabled = !row.id || existingLibelleIds.has(idKey);
                          const checked = addLibelleSelectedIds.some((id) => String(id) === idKey);
                          return (
                            <label key={`add-row-${category}-${idKey}-${row.designation}`} className={`flex items-center gap-2 rounded px-2 py-1 text-xs ${disabled ? 'cursor-not-allowed text-slate-400' : 'cursor-pointer text-slate-700 hover:bg-slate-50'}`}>
                              <input
                                type="checkbox"
                                disabled={disabled}
                                checked={checked}
                                onChange={() => row.id != null && onToggleAddLibelleSelection?.(row.id)}
                              />
                              <span>{isEnglish ? row.designation_en || row.designation : row.designation}</span>
                              {!disabled && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setEditingLineIndex(-1);
                                    setEditingAddLibelleId(String(row.id ?? ''));
                                    setEditLineDraft({
                                      designation: row.designation || '',
                                      designation_en: row.designation_en || '',
                                      category: row.category || '',
                                      unit: row.unit || '',
                                      up: String(row.up ?? 0),
                                      upBuy: String(row.upBuy ?? 0),
                                      hasVat: Boolean(row.hasVat),
                                      modeTransport: currentModeTransport,
                                      mouvement: currentMouvement,
                                      terminals: row.terminalIds || [],
                                      linkedHeader: row.linkedHeader || '',
                                    });
                                  }}
                                  className="ml-auto rounded border border-slate-300 px-1 py-0.5 text-[10px] text-slate-700 hover:bg-slate-100"
                                >
                                  Modifier
                                </button>
                              )}
                              {disabled && <span className="ml-auto text-[10px]">Déjà ajouté</span>}
                            </label>
                          );
                        })}
                      </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  setEditingLineIndex(-2);
                  setEditingAddLibelleId(null);
                  setEditLineDraft({
                    designation: '',
                    designation_en: '',
                    category: Object.keys(groupedAddLibelleOptions)[0] || 'Sans categorie',
                    unit: '',
                    up: '0',
                    upBuy: '0',
                    hasVat: false,
                    modeTransport: String(row['mode de transport'] || ''),
                    mouvement: String(row.mouvement || ''),
                    terminals: [],
                    linkedHeader: '',
                  });
                }}
                className="rounded border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Ajouter un libellé
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditedAddLibellesById({});
                    setCustomAddLibelles([]);
                    onCloseAddLibellesModal?.();
                  }}
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => onConfirmAddLibelles?.(selectedEditableRows)}
                  disabled={!canAddSelectedLibelles}
                  className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-600 disabled:text-slate-300"
                >
                  Ajouter la sélection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {showAddNotesModal && (
        <div className="fixed inset-0 z-[79] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-900">{isEnglish ? 'Add notes' : 'Ajouter des notes'}</h3>
              <button
                type="button"
                onClick={onCloseAddNotesModal}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-[62vh] space-y-2 overflow-y-auto p-4">
              {Object.keys(availableNotesByType).length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  {isEnglish ? 'No note types configured.' : 'Aucun type de note configuré.'}
                </div>
              ) : (
                [...Object.keys(availableNotesByType).filter((type) => type !== 'Comptes bancaires'), 'Comptes bancaires']
                  .filter((typeName, index, arr) => arr.indexOf(typeName) === index && Object.prototype.hasOwnProperty.call(availableNotesByType, typeName))
                  .map((typeName) => (
                  (() => {
                    const notes = availableNotesByType[typeName] || [];
                    const typeKeys = notes.map((noteText) => `${typeName}:::${noteText}`);
                    const allChecked = typeKeys.length > 0 && typeKeys.every((key) => selectedNoteKeys.includes(key));
                    const someChecked = typeKeys.some((key) => selectedNoteKeys.includes(key));
                    return (
                  <div key={`note-type-${typeName}`} className="rounded border border-slate-200">
                    <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCollapsedAddNoteTypes((prev) => ({ ...prev, [typeName]: !prev[typeName] }))}
                          className="inline-flex items-center gap-1 text-left text-xs font-semibold text-slate-800"
                        >
                          <ChevronDown size={12} className={collapsedAddNoteTypes[typeName] ? '-rotate-90' : ''} />
                          {typeName}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRefreshNoteType?.(typeName)}
                          className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                          title={isEnglish ? `Refresh ${typeName}` : `Actualiser ${typeName}`}
                        >
                          <RefreshCw size={11} />
                        </button>
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={allChecked}
                          ref={(el) => {
                            if (el) el.indeterminate = !allChecked && someChecked;
                          }}
                          onChange={(e) => onSetTypeNoteSelection?.(typeName, e.target.checked)}
                        />
                        <span>{isEnglish ? 'Select all' : 'Tout sélectionner'}</span>
                      </label>
                    </div>
                    {!collapsedAddNoteTypes[typeName] && (
                      <div className="space-y-1 p-2">
                        {notes.map((noteText) => {
                          const key = `${typeName}:::${noteText}`;
                          const checked = selectedNoteKeys.includes(key);
                          return (
                            <label key={`note-choice-${key}`} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-slate-700 hover:bg-slate-50">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onToggleNoteSelection?.(key)}
                              />
                              <span>{noteText}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                    );
                  })()
                ))
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
              <button
                type="button"
                onClick={onCloseAddNotesModal}
                className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isEnglish ? 'Cancel' : 'Annuler'}
              </button>
              <button
                type="button"
                onClick={onConfirmAddNotes}
                disabled={selectedNoteKeys.length === 0}
                className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-600 disabled:text-slate-300"
              >
                {isEnglish ? 'Add selected notes' : 'Ajouter les notes sélectionnées'}
              </button>
            </div>
          </div>
        </div>
      )}
      {isEditMode && lineContextMenu && lineContextMenu.x > 0 && (
        <div className="fixed inset-0 z-[80]" onClick={() => setLineContextMenu(null)}>
          <div
            className="absolute z-[81] min-w-[180px] rounded border border-slate-200 bg-white p-1 shadow-lg"
            style={{ left: lineContextMenu.x, top: lineContextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="block w-full rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
              onClick={() => {
                setLineContextMenu(null);
                onOpenAddLibellesModal?.();
              }}
            >
              Ajouter un autre libellé
            </button>
            <button
              type="button"
              className="block w-full rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
              onClick={() => {
                const detailRow = quotationDetails[lineContextMenu.index];
                if (!detailRow) return;
                const qty = Number(detailRow.qty || 0);
                const upFromCotation = qty > 0 ? Number(detailRow.totalHt || 0) / qty : Number(detailRow.up || 0);
                const upBuyFromCotation = qty > 0 ? Number(detailRow.buy || 0) / qty : Number(detailRow.upBuy || 0);
                setEditingLineIndex(lineContextMenu.index);
                setEditLineDraft({
                  designation: detailRow.designation || '',
                  designation_en: detailRow.designation_en || '',
                  category: detailRow.category || '',
                  unit: detailRow.unit || '',
                  up: String(Number.isFinite(upFromCotation) ? upFromCotation : 0),
                  upBuy: String(Number.isFinite(upBuyFromCotation) ? upBuyFromCotation : 0),
                  hasVat: Boolean(detailRow.hasVat),
                  modeTransport: currentModeTransport,
                  mouvement: currentMouvement,
                  terminals: detailRow.terminalIds || [],
                  linkedHeader: detailRow.linkedHeader || '',
                });
                setLineContextMenu(null);
              }}
            >
              Modifier le libellé
            </button>
            <button
              type="button"
              disabled={!contextMenuLineMove.canUp}
              className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs hover:bg-slate-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              onClick={() => {
                if (!contextMenuLineMove.canUp) return;
                onMoveQuotationDetailLine?.(lineContextMenu.index, 'up');
                setLineContextMenu(null);
              }}
            >
              <ArrowUp size={12} className="shrink-0" />
              Monter
            </button>
            <button
              type="button"
              disabled={!contextMenuLineMove.canDown}
              className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs hover:bg-slate-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              onClick={() => {
                if (!contextMenuLineMove.canDown) return;
                onMoveQuotationDetailLine?.(lineContextMenu.index, 'down');
                setLineContextMenu(null);
              }}
            >
              <ArrowDown size={12} className="shrink-0" />
              Descendre
            </button>
            <button
              type="button"
              className="block w-full rounded px-2 py-1 text-left text-xs text-rose-700 hover:bg-rose-50"
              onClick={() => {
                onRemoveQuotationDetailLine?.(lineContextMenu.index);
                setLineContextMenu(null);
              }}
            >
              Retirer libellé
            </button>
            <button
              type="button"
              className="block w-full rounded px-2 py-1 text-left text-xs text-rose-700 hover:bg-rose-50"
              onClick={() => {
                onRemoveQuotationDetailCategory?.(lineContextMenu.category);
                setLineContextMenu(null);
              }}
            >
              Retirer catégorie
            </button>
          </div>
        </div>
      )}
      {editingLineIndex !== null && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingLineIndex === -2
                  ? 'Nouveau - Libelles'
                  : 'Modifier le libellé'}
              </h3>
              <button type="button" onClick={() => setEditingLineIndex(null)} className="rounded p-1 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-4 p-5">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Charge *</label>
                    <input value={editLineDraft.designation} onChange={(e) => setEditLineDraft((p) => ({ ...p, designation: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Charge (ENG)</label>
                    <input value={editLineDraft.designation_en} onChange={(e) => setEditLineDraft((p) => ({ ...p, designation_en: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="block text-sm font-medium text-slate-700">UOM</label>
                      <button
                        type="button"
                        onClick={() => {
                          void (async () => {
                            const next = await onRequestAddUom?.();
                            if (!next) return;
                            setEditLineDraft((prev) => ({ ...prev, unit: next }));
                          })();
                        }}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        Ajouter
                      </button>
                    </div>
                    <select value={editLineDraft.unit} onChange={(e) => setEditLineDraft((p) => ({ ...p, unit: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                      <option value="">Selectionner UOM</option>
                      {uomChoices.map((uom) => <option key={uom} value={uom}>{uom}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Montant achat</label>
                    <input type="number" value={editLineDraft.upBuy} onChange={(e) => setEditLineDraft((p) => ({ ...p, upBuy: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Montant vente</label>
                    <input type="number" value={editLineDraft.up} onChange={(e) => setEditLineDraft((p) => ({ ...p, up: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Marge</label>
                    <input value={String((parseNumber(editLineDraft.up) - parseNumber(editLineDraft.upBuy)).toFixed(2))} readOnly className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Mode transport</label>
                    <select value={editLineDraft.modeTransport} onChange={(e) => setEditLineDraft((p) => ({ ...p, modeTransport: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                      <option value="">Selectionner mode transport</option>
                      <option value="Aérien">Aérien</option>
                      <option value="Maritime">Maritime</option>
                      <option value="Routier">Routier</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Mouvement</label>
                    <select value={editLineDraft.mouvement} onChange={(e) => setEditLineDraft((p) => ({ ...p, mouvement: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                      <option value="">Selectionner mouvement</option>
                      <option value="Import">Import</option>
                      <option value="Export">Export</option>
                    </select>
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="block text-sm font-medium text-slate-700">Categorie</label>
                      <button
                        type="button"
                        onClick={() => {
                          void (async () => {
                            const next = await onRequestAddCategory?.();
                            if (!next) return;
                            setCustomCategoryChoices((prev) => (prev.includes(next) ? prev : [...prev, next]));
                            setEditLineDraft((prev) => ({ ...prev, category: next }));
                          })();
                        }}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        Ajouter
                      </button>
                    </div>
                    <select value={editLineDraft.category} onChange={(e) => setEditLineDraft((p) => ({ ...p, category: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                      <option value="">Selectionner categorie</option>
                      {categoryChoices.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">TVA</label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => !isExonerationRegime && setEditLineDraft((p) => ({ ...p, hasVat: !p.hasVat }))}
                        disabled={isExonerationRegime}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${editLineDraft.hasVat ? 'bg-emerald-600' : 'bg-slate-400'} ${isExonerationRegime ? 'cursor-not-allowed opacity-60' : ''}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${editLineDraft.hasVat ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                      <span className="text-sm text-slate-700">
                        {isExonerationRegime ? 'Désactivé (Exonération)' : (editLineDraft.hasVat ? 'Actif' : 'Inactif')}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Header lié</label>
                    <select
                      value={editLineDraft.linkedHeader}
                      onChange={(e) => setEditLineDraft((p) => ({ ...p, linkedHeader: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Aucun header lié</option>
                      {linkedHeaderChoices.map((header) => (
                        <option key={header} value={header}>{header}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="block text-sm font-medium text-slate-700">Terminal</label>
                      <button
                        type="button"
                        onClick={() => {
                          void (async () => {
                            const modeTransport = String(editLineDraft.modeTransport || '').trim();
                            const created = await onRequestAddTerminal?.(modeTransport);
                            if (!created) return;
                            setCustomTerminalOptions((prev) => (prev.some((item) => item.id === created.id) ? prev : [...prev, created]));
                            setEditLineDraft((prev) => ({ ...prev, terminals: prev.terminals.includes(created.id) ? prev.terminals : [...prev.terminals, created.id] }));
                          })();
                        }}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        Ajouter
                      </button>
                    </div>
                    <div className="max-h-28 space-y-2 overflow-auto rounded-lg border border-slate-300 px-3 py-2">
                      {filteredTerminalOptions.map((terminal) => {
                        const checked = editLineDraft.terminals.includes(terminal.id);
                        return (
                          <label key={terminal.id} className="flex items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setEditLineDraft((p) => ({
                                  ...p,
                                  terminals: e.target.checked
                                    ? [...p.terminals, terminal.id]
                                    : p.terminals.filter((item) => item !== terminal.id),
                                }))
                              }
                            />
                            <span>{terminal.designation}</span>
                          </label>
                        );
                      })}
                      {filteredTerminalOptions.length === 0 && (
                        <div className="text-xs text-slate-500">Aucun terminal pour ce mode de transport.</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            <div className="flex justify-end gap-2 border-t px-4 py-3">
              <button type="button" onClick={() => setEditingLineIndex(null)} className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (editingLineIndex === -1 && editingAddLibelleId) {
                    const targetId = editingAddLibelleId;
                    setEditedAddLibellesById((prev) => {
                      const base = effectiveAddLibelles.find((row) => String(row.id ?? '') === targetId);
                      if (!base) return prev;
                      return {
                        ...prev,
                        [targetId]: {
                          ...base,
                          designation: editLineDraft.designation,
                          designation_en: editLineDraft.designation_en,
                          category: editLineDraft.category || base.category,
                          unit: editLineDraft.unit,
                          up: parseNumber(editLineDraft.up),
                          upBuy: parseNumber(editLineDraft.upBuy),
                          hasVat: editLineDraft.hasVat,
                          linkedHeader: editLineDraft.linkedHeader || '',
                        },
                      };
                    });
                    setEditingAddLibelleId(null);
                  } else if (editingLineIndex === -2) {
                    if (!onCreateLibelle) return;
                    const created = await onCreateLibelle({
                      designation: editLineDraft.designation,
                      designation_en: editLineDraft.designation_en,
                      category: editLineDraft.category || 'Sans categorie',
                      unit: editLineDraft.unit,
                      up: parseNumber(editLineDraft.up),
                      upBuy: parseNumber(editLineDraft.upBuy),
                      hasVat: editLineDraft.hasVat,
                      modeTransport: editLineDraft.modeTransport,
                      mouvement: editLineDraft.mouvement,
                      terminals: editLineDraft.terminals.filter((id) => Number(id) > 0),
                      linkedHeader: editLineDraft.linkedHeader || '',
                    });
                    if (!created || created.id == null) return;
                    const createdId = String(created.id);
                    setCustomAddLibelles((prev) => [...prev, recomputeDetail(created)]);
                    onToggleAddLibelleSelection?.(createdId);
                  } else if (editingLineIndex >= 0) {
                    const patchPayload = {
                      designation: editLineDraft.designation,
                      designation_en: editLineDraft.designation_en,
                      category: editLineDraft.category,
                      unit: editLineDraft.unit,
                      up: parseNumber(editLineDraft.up),
                      upBuy: parseNumber(editLineDraft.upBuy),
                      hasVat: editLineDraft.hasVat,
                      linkedHeader: editLineDraft.linkedHeader || '',
                    };
                    const persisted = await onPersistQuotationDetailLine?.(editingLineIndex, patchPayload);
                    if (!persisted) return;
                    onPatchQuotationDetailLine?.(editingLineIndex, patchPayload);
                  }
                  setEditingLineIndex(null);
                  setEditingAddLibelleId(null);
                }}
                className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}