import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Plus, RefreshCw, Search, X, FileText, FileSpreadsheet, Image as ImageIcon, Eye, ClipboardEdit, Copy, FolderOpen, Trophy, FilePlus2, Trash2, ChevronDown, CheckCircle2 } from 'lucide-react';
import Swal from 'sweetalert2';
import { supabase } from '../services/supabase';
import { dedupeEmails, sendCotationNotification } from '../services/cotationNotificationService';
import { usePermission } from '../hooks/usePermission';
import { useAuth } from '../contexts/AuthContext';
import AccessDenied from '../components/AccessDenied';
import AnimatedEmptyState from '../components/AnimatedEmptyState';
import CotationPreviewModal from '../components/CotationPreviewModal';
import logo2 from '../images/logo2.png';

/** SweetAlert2 html: Font Awesome 4 (see index.html) — one vehicle at a time, no default spinner */
const LOGISTICS_SWAL_LOADER_HTML = `
  <div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:8px 0 4px;">
    <div style="font-size:13px;color:#475569;">Synchronisation logistique...</div>
    <div class="logi-seq-wrap" style="width:200px;height:40px;display:flex;align-items:center;justify-content:center;">
      <div class="logi-seq" style="position:relative;width:180px;height:32px;">
        <i class="fa fa-truck" style="position:absolute;left:50%;top:50%;font-size:20px;color:#4f46e5;opacity:0;animation:logiTruck 7.2s ease-in-out infinite;"></i>
        <i class="fa fa-ship" style="position:absolute;left:50%;top:50%;font-size:20px;color:#0369a1;opacity:0;animation:logiShip 7.2s ease-in-out infinite;"></i>
        <i class="fa fa-plane" style="position:absolute;left:50%;top:50%;font-size:20px;color:#0d9488;opacity:0;animation:logiPlane 7.2s ease-in-out infinite;"></i>
      </div>
    </div>
    <style>
      @keyframes logiTruck {
        0%, 2% { opacity: 0; transform: translate(-50%, -50%) translateX(-28px); }
        8%, 22% { opacity: 1; transform: translate(-50%, -50%) translateX(0); }
        28%, 100% { opacity: 0; transform: translate(-50%, -50%) translateX(28px); }
      }
      @keyframes logiShip {
        0%, 30% { opacity: 0; transform: translate(-50%, -50%) translateX(-28px); }
        36%, 50% { opacity: 1; transform: translate(-50%, -50%) translateX(0); }
        56%, 100% { opacity: 0; transform: translate(-50%, -50%) translateX(28px); }
      }
      @keyframes logiPlane {
        0%, 62% { opacity: 0; transform: translate(-50%, -50%) translateX(-28px); }
        68%, 82% { opacity: 1; transform: translate(-50%, -50%) translateX(0); }
        88%, 100% { opacity: 0; transform: translate(-50%, -50%) translateX(28px); }
      }
    </style>
  </div>
`;

type Cotation = {
  id?: number | string;
  code: string;
  Scope: string;
  scope?: string;
  Region: string;
  region?: string;
  devise: string;
  service_vendu: string;
  gestionnaire_cotation: string;
  nature: string;
  categorie_nature: string;
  client: string;
  mouvement: string;
  'mode de transport': string;
  'Réference mail': string;
  Deadline: string;
  deadline?: string;
  Langue: string;
  langue?: string;
  terminale?: string;
  validité: string;
  validation_commercial: string;
  validation_operation: string;
  validation_dg: string;
  statut?: string;
  note?: string;
  rejet?: string;
  headers?: string;
  calculcbm?: string | number | null;
  debours?: string | null;
  prestations?: string | null;
  hasfile: string;
  date_reception?: string;
  created_at?: string;
  updated_at?: string;
};

type CargoHeaderEntry = {
  id?: number | string;
  designation_fr: string;
  designation_en?: string;
  type_du_champs?: string;
  option?: string;
  value?: string;
};

type CbmCalculationInput = {
  uom: string;
};

type CbmPackageRow = {
  length: string;
  width: string;
  height: string;
  colis: string;
  poidsBrut: string;
  containerSize?: '20' | '40' | '';
  containerType?: 'Dry' | 'Reefer' | 'FlatRack' | 'HighCube' | '';
};

type UomOption = {
  id: number;
  uom: string;
  symbole?: string;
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
  /** Ordre d’affichage / persistance dans debours & prestations (JSON cotation). */
  orderInCotation?: number;
};

type CotationClientPayload = {
  client_name?: string;
  poc_name?: string;
  poc_phone?: string;
  poc_email?: string;
};

type CotationNoteSection = {
  type: string;
  notes: string[];
};

type TerminalOption = {
  id: number;
  designation: string;
  mode_transport?: string;
};

type UomLookup = {
  values: string[];
  symbolByUom: Record<string, string>;
};

type ValidationAgentOption = {
  id: number;
  name: string;
  email: string;
  role?: string;
  region?: string;
};

type RejectionHistoryEntry = {
  rejected_at: string;
  validator_email: string;
  validator_name: string;
  reason: string;
};

type CreatePreviewLibelleInput = {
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
};

type CbmComputation = {
  uom: string;
  rows: Array<{
    length: number;
    width: number;
    height: number;
    colis: number;
    poidsBrut: number;
    containerSize?: '20' | '40' | '';
    containerType?: 'Dry' | 'Reefer' | 'FlatRack' | 'HighCube' | '';
  }>;
  totals: {
    volume: number;
    poidsBrut: number;
    poidsNet: number;
    conteneur20: number;
    conteneur40: number;
    totalConteneurs: number;
  };
};

const VAT_RATE = 0.16;

const recomputeQuotationRow = (row: QuotationDetailLine): QuotationDetailLine => {
  const qty = Number.isFinite(row.qty) ? row.qty : 0;
  const up = Number.isFinite(row.up) ? row.up : 0;
  const upBuy = Number.isFinite(row.upBuy) ? row.upBuy : 0;
  const totalHt = qty * up;
  const buy = qty * upBuy;
  const vat = row.hasVat ? totalHt * VAT_RATE : 0;
  const vatBuy = row.hasVat ? buy * VAT_RATE : 0;
  const ttc = totalHt + vat;
  const marge = totalHt - buy;
  return {
    ...row,
    qty,
    up,
    upBuy,
    totalHt,
    buy,
    vat,
    vatBuy,
    ttc,
    marge,
  };
};

const normalizeHeaderKey = (value?: string) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const getDisplayStatusLabel = (status?: string) => {
  const raw = String(status || 'Draft');
  const key = normalizeHeaderKey(raw);
  if (key.includes(normalizeHeaderKey('en attente validation niveau 1'))) return '1er validation';
  if (key.includes(normalizeHeaderKey('en attente validation niveau 2'))) return '2eme validation';
  return raw;
};

const HEADER_TOKEN_STOPWORDS = new Set([
  'de', 'du', 'des', 'la', 'le', 'les', 'et', 'ou', 'the', 'a', 'an', 'for', 'to',
  'value', 'valeur', 'field', 'champ', 'header', 'linked', 'lie', 'calc', 'calcul',
]);

const tokenizeHeaderKey = (value?: string): string[] =>
  normalizeHeaderKey(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !HEADER_TOKEN_STOPWORDS.has(token));

type HeaderSemanticKind =
  | 'gross_weight'
  | 'net_weight'
  | 'weight'
  | 'volume'
  | 'fob'
  | 'assurance'
  | 'fret'
  | 'unknown';

const detectHeaderSemantic = (value?: string): HeaderSemanticKind => {
  const key = normalizeHeaderKey(value);
  if (!key) return 'unknown';
  if (key.includes('poids brut') || key.includes('gross weight') || key.includes('gross wt') || key.includes('brut weight')) return 'gross_weight';
  if (key.includes('poids net') || key.includes('net weight') || key.includes('net wt')) return 'net_weight';
  if (key.includes('poids') || key.includes('weight') || key.includes('kg') || key.includes('kilogram')) return 'weight';
  if (key.includes('volume') || key.includes('cbm') || key.includes('m3') || key.includes('cube')) return 'volume';
  if (key.includes('fob')) return 'fob';
  if (key.includes('assurance') || key.includes('insurance')) return 'assurance';
  if (key.includes('fret') || key.includes('freight')) return 'fret';
  return 'unknown';
};

const parseNumericHeaderValue = (value?: string): number => {
  const raw = String(value || '').trim();
  if (!raw) return 0;
  const withoutSpaces = raw.replace(/\s+/g, '');
  const normalized = withoutSpaces.replace(/[^\d,.-]/g, '');
  if (!normalized) return 0;

  const lastComma = normalized.lastIndexOf(',');
  const lastDot = normalized.lastIndexOf('.');
  let canonical = normalized;
  if (lastComma >= 0 && lastDot >= 0) {
    // Keep the latest separator as decimal, strip the other.
    if (lastComma > lastDot) {
      canonical = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      canonical = normalized.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    canonical = normalized.replace(',', '.');
  }
  const parsed = Number(canonical);
  return Number.isFinite(parsed) ? parsed : 0;
};

const applyCifCalculation = (headers: CargoHeaderEntry[]): CargoHeaderEntry[] => {
  const fob = headers.find((item) => normalizeHeaderKey(item.designation_fr).includes('fob'));
  const assurance = headers.find((item) => normalizeHeaderKey(item.designation_fr).includes('assurance'));
  const fret = headers.find((item) => normalizeHeaderKey(item.designation_fr).includes('fret'));
  const cifIndex = headers.findIndex(
    (item) => String(item.option || '').trim() === 'calcul CIF (valeur FOB+Assurance+fret)'
  );
  if (cifIndex < 0) return headers;
  const total = parseNumericHeaderValue(fob?.value) + parseNumericHeaderValue(assurance?.value) + parseNumericHeaderValue(fret?.value);
  return headers.map((item, index) =>
    index === cifIndex
      ? { ...item, value: total > 0 ? String(total) : '' }
      : item
  );
};

const toMeters = (value: number, uomRaw: string): number => {
  const uom = normalizeHeaderKey(uomRaw);
  if (uom.includes('mm')) return value / 1000;
  if (uom.includes('cm')) return value / 100;
  if (uom.includes('dm')) return value / 10;
  if (uom.includes('ft') || uom.includes('feet') || uom.includes('pied')) return value * 0.3048;
  if (uom.includes('in') || uom.includes('inch') || uom.includes('pouce')) return value * 0.0254;
  return value;
};

const applyCbmCalculation = (
  headers: CargoHeaderEntry[],
  result: { volume: number; poidsBrut: number; poidsNet: number; conteneur20?: number; conteneur40?: number; totalConteneurs?: number }
): CargoHeaderEntry[] => {
  const isVolumeField = (key: string) =>
    key.includes('volume') || key.includes('cbm');
  const isPoidsBrutField = (key: string) =>
    key.includes('poids brut') || key.includes('gross weight') || key.includes('brut weight');
  const isPoidsNetField = (key: string) =>
    key.includes('poids net') || key.includes('net weight');
  const isConteneur20Field = (key: string) =>
    (key.includes('conteneur') || key.includes('container')) &&
    (key.includes('20') || key.includes("20'") || key.includes('20p'));
  const isConteneur40Field = (key: string) =>
    (key.includes('conteneur') || key.includes('container')) &&
    (key.includes('40') || key.includes("40'") || key.includes('40p'));
  const isTotalConteneurField = (key: string) =>
    (
      ((key.includes('total') || key.includes('nombre') || key.includes('nbr') || key.includes('count')) &&
      (key.includes('conteneur') || key.includes('container')))
      || key.replace(/\s+/g, '').includes('totalconteneur')
      || key.replace(/\s+/g, '').includes('totalcontainer')
    );
  return headers.map((item) => {
    const frKey = normalizeHeaderKey(item.designation_fr);
    const enKey = normalizeHeaderKey(item.designation_en);
    if (isVolumeField(frKey) || isVolumeField(enKey)) return { ...item, value: String(result.volume) };
    if (isPoidsNetField(frKey) || isPoidsNetField(enKey)) return { ...item, value: String(result.poidsNet) };
    if (isPoidsBrutField(frKey) || isPoidsBrutField(enKey)) return { ...item, value: String(result.poidsBrut) };
    if (isConteneur20Field(frKey) || isConteneur20Field(enKey)) return { ...item, value: String(result.conteneur20 ?? 0) };
    if (isConteneur40Field(frKey) || isConteneur40Field(enKey)) return { ...item, value: String(result.conteneur40 ?? 0) };
    if (isTotalConteneurField(frKey) || isTotalConteneurField(enKey)) return { ...item, value: String(result.totalConteneurs ?? 0) };
    return item;
  });
};

const EMPTY_FORM: Cotation = {
  code: '',
  Scope: '',
  Region: '',
  devise: '',
  service_vendu: '',
  gestionnaire_cotation: '',
  nature: '',
  categorie_nature: '',
  client: '',
  mouvement: '',
  'mode de transport': '',
  'Réference mail': '',
  Deadline: '',
  Langue: '',
  validité: '',
  validation_commercial: '',
  validation_operation: '',
  validation_dg: '',
  hasfile: '',
};
const DUPLICATE_PREFILL_STORAGE_KEY = 'sgl_cotation_duplicate_prefill_v1';

interface Props {
  menuTitle?: string;
  activeMenu?: string;
  autoOpenCreate?: boolean;
  onNavigateMenu?: (menu: string) => void;
  focusCotationCode?: string | null;
}

const getFileKind = (name: string) => {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (['pdf'].includes(ext)) return 'pdf';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return 'image';
  return 'other';
};

const FileKindIcon = ({ fileName }: { fileName: string }) => {
  const kind = getFileKind(fileName);
  if (kind === 'excel') return <FileSpreadsheet size={14} className="text-emerald-600" />;
  if (kind === 'image') return <ImageIcon size={14} className="text-blue-600" />;
  return <FileText size={14} className="text-rose-600" />;
};

const getTransportBadgeClass = (mode?: string) => {
  const key = normalizeHeaderKey(mode);
  if (key.includes('aer')) return 'bg-sky-100 text-sky-700 border-sky-200';
  if (key.includes('marit') || key.includes('sea')) return 'bg-indigo-100 text-indigo-700 border-indigo-200';
  if (key.includes('rout') || key.includes('road') || key.includes('camion')) return 'bg-amber-100 text-amber-700 border-amber-200';
  if (key.includes('fer') || key.includes('rail')) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

const Field = ({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-semibold text-slate-600">
      {label}{required ? ' *' : ''}
    </span>
    {children}
  </label>
);

const toDateTimeLocalValue = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
};

const nowDateTimeLocalValue = () => {
  const now = new Date();
  now.setSeconds(0, 0);
  return toDateTimeLocalValue(now.toISOString());
};

const parseValidationSignature = (rawValue?: unknown): { email: string; date?: string; heure?: string } => {
  const raw = String(rawValue || '').trim();
  if (!raw) return { email: '' };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        email: String((parsed as { email?: unknown }).email || '').trim(),
        date: String((parsed as { date?: unknown }).date || '').trim() || undefined,
        heure: String((parsed as { heure?: unknown }).heure || '').trim() || undefined,
      };
    }
  } catch {
    // Legacy plain-string format fallback handled below.
  }
  if (raw.includes('|')) {
    return { email: raw.split('|')[0].trim() };
  }
  return { email: raw };
};

const extractValidatorEmail = (rawValue?: string) => {
  const raw = parseValidationSignature(rawValue).email.toLowerCase();
  if (!raw) return '';
  return raw;
};

const buildValidatorSignature = (email?: string) => {
  const cleanEmail = String(email || '').trim();
  return JSON.stringify({ email: cleanEmail });
};

const withValidationDateTime = (rawValue?: string) => {
  const current = parseValidationSignature(rawValue);
  const now = new Date();
  const date = now.toLocaleDateString('fr-FR');
  const heure = now.toLocaleTimeString('fr-FR', { hour12: false });
  return JSON.stringify({
    email: current.email,
    date,
    heure,
  });
};

/** Ligne sérialisée dans debours / prestations (cotation), avec ordre global pour rechargement. */
function serializeQuotationLineForStorage(line: QuotationDetailLine, orderInCotation: number) {
  return {
    id: line.id,
    category: line.category || 'Sans categorie',
    category_fr: line.category_fr ?? line.category,
    category_en: line.category_en,
    designation: line.designation,
    designation_en: line.designation_en,
    unit: line.unit,
    uomSymbol: line.uomSymbol,
    hasVat: line.hasVat,
    qty: line.qty,
    up: line.up,
    totalHt: line.totalHt,
    vat: line.vat,
    ttc: line.ttc,
    upBuy: line.upBuy,
    buy: line.buy,
    vatBuy: line.vatBuy,
    marge: line.marge,
    linkedHeader: line.linkedHeader,
    terminalIds: Array.isArray(line.terminalIds) ? line.terminalIds : [],
    orderInCotation,
  };
}

const parseClientField = (value?: string | null): CotationClientPayload => {
  const raw = String(value || '').trim();
  if (!raw) return {};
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
    return { client_name: raw };
  } catch {
    return { client_name: raw };
  }
};

const getClientDisplayName = (value?: string | null) => {
  const parsed = parseClientField(value);
  return String(parsed.client_name || '').trim();
};

const buildClientField = (clientName: string, selectedPoc?: { nom_complet?: string; contact?: string; email?: string } | null) =>
  JSON.stringify({
    client_name: String(clientName || '').trim() || null,
    poc_name: selectedPoc?.nom_complet || null,
    poc_phone: selectedPoc?.contact || null,
    poc_email: selectedPoc?.email || null,
  });

const parseCotationNoteSections = (value?: string | null): CotationNoteSection[] => {
  const raw = String(value || '').trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((entry: any) => ({
          type: String(entry?.type || '').trim(),
          notes: Array.isArray(entry?.notes)
            ? entry.notes.map((n: any) => String(n || '').trim()).filter(Boolean)
            : [],
        }))
        .filter((entry) => entry.type && entry.notes.length > 0);
    }
    if (parsed && typeof parsed === 'object') {
      const maybePoc = parsed as Record<string, unknown>;
      if (maybePoc.poc_name || maybePoc.poc_email || maybePoc.poc_phone) return [];
    }
    return [];
  } catch {
    return [];
  }
};

const stringifyCotationNoteSections = (sections: CotationNoteSection[]) => {
  const cleaned = sections
    .map((section) => ({
      type: String(section.type || '').trim(),
      notes: Array.from(new Set((section.notes || []).map((n) => String(n || '').trim()).filter(Boolean))),
    }))
    .filter((section) => section.type && section.notes.length > 0);
  return cleaned.length > 0 ? JSON.stringify(cleaned) : null;
};

const isStructuredColumnEmpty = (value: unknown): boolean => {
  if (value == null) return true;
  const raw = String(value).trim();
  if (!raw) return true;
  if (raw === 'null' || raw === 'undefined') return true;
  try {
    const parsed = JSON.parse(raw);
    if (parsed == null) return true;
    if (Array.isArray(parsed)) return parsed.length === 0;
    if (typeof parsed === 'object') return Object.keys(parsed as Record<string, unknown>).length === 0;
    return false;
  } catch {
    return false;
  }
};

export default function CotationsManagementPage({ menuTitle = 'Cotations', activeMenu = 'ao-cotations', autoOpenCreate = false, onNavigateMenu, focusCotationCode = null }: Props) {
  // Permissions principales de la page (affichage, creation, edition).
  const { canView, canCreate, canEdit, canDelete, hasPermission } = usePermission();
  const { agent } = useAuth();
  const canCreateRow =
    canCreate('ao-cotations') ||
    canCreate('ao-cotation') ||
    canCreate('paramettre') ||
    canEdit('ao-cotations') ||
    canEdit('ao-cotation') ||
    canEdit('paramettre');
  // Etat principal: liste, filtres, formulaires et modales.
  const [rows, setRows] = useState<Cotation[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const isCreateOnlyEntry = activeMenu === 'ao-cotations-nouvelle';
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editInfoOnlyMode, setEditInfoOnlyMode] = useState(false);
  const [hasAutoOpenedNewModal, setHasAutoOpenedNewModal] = useState(false);
  const [createFromTemplate, setCreateFromTemplate] = useState(false);
  const [isDuplicateCreation, setIsDuplicateCreation] = useState(false);
  const [editingRow, setEditingRow] = useState<Cotation | null>(null);
  const [form, setForm] = useState<Cotation>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [serviceOptions, setServiceOptions] = useState<string[]>([]);
  const [clientOptions, setClientOptions] = useState<string[]>([]);
  const [natureOptions, setNatureOptions] = useState<string[]>([]);
  const [agentOptions, setAgentOptions] = useState<string[]>([]);
  const [agentOptionsByRegion, setAgentOptionsByRegion] = useState<Record<string, string[]>>({});
  const [regionOptions, setRegionOptions] = useState<string[]>([]);
  const [agentNameByEmail, setAgentNameByEmail] = useState<Record<string, string>>({});
  const [selectedRegion, setSelectedRegion] = useState('all');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [nextCode, setNextCode] = useState('');
  const [clientSuggestionsOpen, setClientSuggestionsOpen] = useState(false);
  const [isDragOverFiles, setIsDragOverFiles] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; row: Cotation } | null>(null);
  const [previewRow, setPreviewRow] = useState<Cotation | null>(null);
  const [previewClientAddress, setPreviewClientAddress] = useState('');
  const [previewPocOptions, setPreviewPocOptions] = useState<
    Array<{ id: number; nom_complet: string; email?: string; contact?: string }>
  >([]);
  const [previewSelectedPocId, setPreviewSelectedPocId] = useState<number | null>(null);
  const [previewEditMode, setPreviewEditMode] = useState(false);
  const [previewCargoHeaders, setPreviewCargoHeaders] = useState<CargoHeaderEntry[]>([]);
  const [previewQuotationDetails, setPreviewQuotationDetails] = useState<QuotationDetailLine[]>([]);
  const previewCargoHeadersRef = useRef<CargoHeaderEntry[]>([]);
  const [showAddLibelleModal, setShowAddLibelleModal] = useState(false);
  const [loadingAddLibelleOptions, setLoadingAddLibelleOptions] = useState(false);
  const [availableAddLibelleOptions, setAvailableAddLibelleOptions] = useState<QuotationDetailLine[]>([]);
  const [previewAllCategoryOptions, setPreviewAllCategoryOptions] = useState<string[]>([]);
  const [selectedAddLibelleIds, setSelectedAddLibelleIds] = useState<Array<number | string>>([]);
  const [previewTerminalValues, setPreviewTerminalValues] = useState<string[]>([]);
  const [previewTerminalOptions, setPreviewTerminalOptions] = useState<TerminalOption[]>([]);
  const [previewUomOptions, setPreviewUomOptions] = useState<string[]>([]);
  const [previewUomSymbolByUom, setPreviewUomSymbolByUom] = useState<Record<string, string>>({});
  const [previewHeaderLinkOptions, setPreviewHeaderLinkOptions] = useState<string[]>([]);
  const [previewNoteSections, setPreviewNoteSections] = useState<CotationNoteSection[]>([]);
  const [showAddNoteModal, setShowAddNoteModal] = useState(false);
  const [previewAvailableNotesByType, setPreviewAvailableNotesByType] = useState<Record<string, string[]>>({});
  const [selectedPreviewNoteKeys, setSelectedPreviewNoteKeys] = useState<string[]>([]);
  const [showSubmitValidationPanel, setShowSubmitValidationPanel] = useState(false);
  const [closingSubmitValidationPanel, setClosingSubmitValidationPanel] = useState(false);
  const [loadingValidationAgents, setLoadingValidationAgents] = useState(false);
  const [submittingWithValidation, setSubmittingWithValidation] = useState(false);
  const [commercialValidators, setCommercialValidators] = useState<ValidationAgentOption[]>([]);
  const [dgValidators, setDgValidators] = useState<ValidationAgentOption[]>([]);
  const [selectedCommercialValidatorId, setSelectedCommercialValidatorId] = useState<number | null>(null);
  const [selectedDgValidatorId, setSelectedDgValidatorId] = useState<number | null>(null);
  const [collapsedValidationLevels, setCollapsedValidationLevels] = useState<Record<'lvl1' | 'lvl2', boolean>>({
    lvl1: false,
    lvl2: false,
  });
  const [sendEmailNotifications, setSendEmailNotifications] = useState(true);
  const [showRejectValidationPanel, setShowRejectValidationPanel] = useState(false);
  const [closingRejectValidationPanel, setClosingRejectValidationPanel] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [submittingReject, setSubmittingReject] = useState(false);
  const [rejectSidebarMode, setRejectSidebarMode] = useState<'new' | 'history'>('new');

  useEffect(() => {
    previewCargoHeadersRef.current = previewCargoHeaders;
  }, [previewCargoHeaders]);
  const [refreshingPreviewHeaders, setRefreshingPreviewHeaders] = useState(false);
  const [loadingPreviewQuotationDetails, setLoadingPreviewQuotationDetails] = useState(false);
  const [savingPreviewCotation, setSavingPreviewCotation] = useState(false);
  const [showCbmModal, setShowCbmModal] = useState(false);
  const [loadingUomOptions, setLoadingUomOptions] = useState(false);
  const [cbmUomOptions, setCbmUomOptions] = useState<UomOption[]>([]);
  const [cbmContainerTypeOptions, setCbmContainerTypeOptions] = useState<string[]>([]);
  const [previewCbmComputation, setPreviewCbmComputation] = useState<CbmComputation | null>(null);
  const [cbmForm, setCbmForm] = useState<CbmCalculationInput>({
    uom: '',
  });
  const [cbmRows, setCbmRows] = useState<CbmPackageRow[]>([
    { length: '', width: '', height: '', colis: '1', poidsBrut: '', containerSize: '', containerType: '' },
  ]);
  const [addingPreviewDocuments, setAddingPreviewDocuments] = useState(false);
  const [filesViewer, setFilesViewer] = useState<{ row: Cotation; files: string[] } | null>(null);
  const [activePreviewFile, setActivePreviewFile] = useState<string>('');
  const [activePreviewUrl, setActivePreviewUrl] = useState<string>('');
  const [loadingPreviewUrl, setLoadingPreviewUrl] = useState(false);
  const [previewUrlError, setPreviewUrlError] = useState('');
  const [clientPocOptions, setClientPocOptions] = useState<Array<{ id: number; nom_complet: string; email?: string; contact?: string }>>([]);
  const [selectedPocId, setSelectedPocId] = useState<number | null>(null);
  const [showQuickUomModal, setShowQuickUomModal] = useState(false);
  const [quickUomInput, setQuickUomInput] = useState('');
  const [showQuickCategoryModal, setShowQuickCategoryModal] = useState(false);
  const [quickCategorySearch, setQuickCategorySearch] = useState('');
  const [quickCategoryRows, setQuickCategoryRows] = useState<Array<{ id: number; categorie: string; categorie_eng?: string; type?: string }>>([]);
  const [quickCategoryFr, setQuickCategoryFr] = useState('');
  const [quickCategoryEng, setQuickCategoryEng] = useState('');
  const [quickCategoryType, setQuickCategoryType] = useState<'Débours' | 'Prestation'>('Débours');
  const [editingQuickCategoryId, setEditingQuickCategoryId] = useState<number | null>(null);
  const [showQuickTerminalModal, setShowQuickTerminalModal] = useState(false);
  const [quickTerminalForm, setQuickTerminalForm] = useState<{ designation: string; mode_transport: string; point_entree: string; region: string }>({
    designation: '',
    mode_transport: '',
    point_entree: '',
    region: '',
  });
  const [quickPointEntreeOptions, setQuickPointEntreeOptions] = useState<string[]>([]);
  const [quickRegionOptions, setQuickRegionOptions] = useState<string[]>([]);
  const filteredAgentOptions = useMemo(() => {
    const regionKey = String(form.Region || '').trim().toLowerCase();
    if (!regionKey) return agentOptions;
    const matched = Object.entries(agentOptionsByRegion).find(
      ([region]) => String(region).trim().toLowerCase() === regionKey
    )?.[1];
    return matched && matched.length > 0 ? matched : [];
  }, [form.Region, agentOptions, agentOptionsByRegion]);
  const quickUomResolverRef = useRef<((value: string | null) => void) | null>(null);
  const quickCategoryResolverRef = useRef<((value: string | null) => void) | null>(null);
  const quickTerminalResolverRef = useRef<((value: TerminalOption | null) => void) | null>(null);
  const consumedDeepLinkCotationRef = useRef<string | null>(null);
  const canQuickAdd =
    canCreate('paramettre') ||
    canCreate('ao-cotations') ||
    canCreate('ao-cotation');
  const canProcessRow =
    canEdit('ao-cotations') ||
    canEdit('ao-cotation') ||
    canEdit('paramettre');
  const canMarkAsWonBase =
    hasPermission('ao-cotations', 'marquer_gagne') ||
    hasPermission('ao-cotation', 'marquer_gagne') ||
    hasPermission('paramettre', 'marquer_gagne');
  const canDuplicateRowAction =
    hasPermission('ao-cotations', 'dupliquer') ||
    hasPermission('ao-cotation', 'dupliquer') ||
    hasPermission('paramettre', 'dupliquer');
  const canValidateLevel1Action =
    hasPermission('ao-cotations', 'valider_niveau_1') ||
    hasPermission('ao-cotation', 'valider_niveau_1') ||
    hasPermission('paramettre', 'valider_niveau_1');
  const canValidateLevel2Action =
    hasPermission('ao-cotations', 'valider_niveau_2') ||
    hasPermission('ao-cotation', 'valider_niveau_2') ||
    hasPermission('paramettre', 'valider_niveau_2');
  const canUpdateCotationAction =
    hasPermission('ao-cotations', 'mettre_a_jour') ||
    hasPermission('ao-cotation', 'mettre_a_jour') ||
    hasPermission('paramettre', 'mettre_a_jour') ||
    // Backward compatibility: fallback to legacy edit rights.
    canEdit('ao-cotations') ||
    canEdit('ao-cotation') ||
    canEdit('paramettre');
  const canSubmitCotationAction =
    hasPermission('ao-cotations', 'soumettre') ||
    hasPermission('ao-cotation', 'soumettre') ||
    hasPermission('paramettre', 'soumettre') ||
    // Backward compatibility: fallback to legacy create rights.
    canCreate('ao-cotations') ||
    canCreate('ao-cotation') ||
    canCreate('paramettre');
  const canCreateFinancialSheet =
    hasPermission('ao-cotations', 'creer_fiche_financiere') ||
    hasPermission('ao-cotation', 'creer_fiche_financiere') ||
    hasPermission('paramettre', 'creer_fiche_financiere');
  const canViewOwnCotations =
    hasPermission('ao-cotations', 'voir_mes_cotations') ||
    hasPermission('ao-cotation', 'voir_mes_cotations') ||
    hasPermission('paramettre', 'voir_mes_cotations');
  const canViewRegionCotations =
    hasPermission('ao-cotations', 'voir_cotations_region') ||
    hasPermission('ao-cotation', 'voir_cotations_region') ||
    hasPermission('paramettre', 'voir_cotations_region');
  const canViewAllCotations =
    hasPermission('ao-cotations', 'voir_toutes_cotations') ||
    hasPermission('ao-cotation', 'voir_toutes_cotations') ||
    hasPermission('paramettre', 'voir_toutes_cotations');
  const canMarkAsWon = canMarkAsWonBase && canValidateLevel2Action;
  const canDeleteRowAction =
    canDelete('ao-cotations') ||
    canDelete('ao-cotation') ||
    canDelete('paramettre');
  const showProcessAction = activeMenu === 'ao-cotations-draft';
  const showMarkAsWonAction = activeMenu === 'ao-cotations-validee';
  const isRejectedStatus = (value?: string) => {
    const key = normalizeHeaderKey(String(value || ''));
    return key.includes('rejet');
  };
  const isPendingValidationStatus = (value?: string) => {
    const key = normalizeHeaderKey(String(value || ''));
    const hasPendingAndValidation =
      (key.includes('enattentevalidation') || key.includes('enattentedevalidation')) ||
      (key.includes('attente') && key.includes('validation'));
    return hasPendingAndValidation && (key.includes('niveau1') || key.includes('niveau2'));
  };
  const isAwaitingValidationForReject = (value?: string) => {
    const key = normalizeHeaderKey(String(value || ''));
    return (
      key.includes('enattentevalidation') ||
      key.includes('enattentedevalidation') ||
      (key.includes('attente') && key.includes('validation'))
    );
  };
  const canMutateCotation = (row?: Cotation | null) => {
    if (!row) return false;
    if (isRejectedStatus(row.statut)) return true;
    const statusKey = normalizeHeaderKey(String(row.statut || ''));
    const isPendingLevel1 = statusKey.includes(normalizeHeaderKey('en attente validation niveau 1'));
    const isPendingLevel2 = statusKey.includes(normalizeHeaderKey('en attente validation niveau 2'));
    if (isPendingLevel1 || isPendingLevel2) {
      if (!canUpdateCotationAction) return false;
      const currentUserEmail = String(agent?.email || '').trim().toLowerCase();
      if (!currentUserEmail) return false;
      if (isPendingLevel1) {
        const level1ValidatorEmail = extractValidatorEmail(row.validation_commercial);
        return Boolean(level1ValidatorEmail) && level1ValidatorEmail === currentUserEmail;
      }
      const level2ValidatorEmail = extractValidatorEmail(row.validation_dg);
      return Boolean(level2ValidatorEmail) && level2ValidatorEmail === currentUserEmail;
    }
    if (!canUpdateCotationAction) return false;
    return true;
  };
  const canCurrentUserActAsSelectedValidator = (row?: Cotation | null): boolean => {
    if (!row) return false;
    const statusKey = normalizeHeaderKey(String(row.statut || ''));
    const currentUserEmail = String(agent?.email || '').trim().toLowerCase();
    if (!currentUserEmail) return false;
    const isPendingLevel1 = statusKey.includes(normalizeHeaderKey('en attente validation niveau 1'));
    // Règle métier: un validateur niveau 2 peut agir au niveau 1.
    if (isPendingLevel1 && canValidateLevel2Action) return true;
    if (statusKey.includes(normalizeHeaderKey('en attente validation niveau 1'))) {
      const level1ValidatorEmail = extractValidatorEmail(row.validation_commercial);
      return Boolean(level1ValidatorEmail) && level1ValidatorEmail === currentUserEmail;
    }
    if (statusKey.includes(normalizeHeaderKey('en attente validation niveau 2'))) {
      const level2ValidatorEmail = extractValidatorEmail(row.validation_dg);
      return Boolean(level2ValidatorEmail) && level2ValidatorEmail === currentUserEmail;
    }
    return false;
  };
  const canCurrentUserValidateRow = (row?: Cotation | null): boolean => {
    if (!row || !canCurrentUserActAsSelectedValidator(row)) return false;
    const statusKey = normalizeHeaderKey(String(row.statut || ''));
    if (statusKey.includes(normalizeHeaderKey('en attente validation niveau 1'))) {
      return canValidateLevel1Action || canValidateLevel2Action;
    }
    if (statusKey.includes(normalizeHeaderKey('en attente validation niveau 2'))) return canValidateLevel2Action;
    return false;
  };
  const isValidatedStatus = (value?: string) => {
    const key = normalizeHeaderKey(String(value || ''));
    return key === normalizeHeaderKey('validée') || key === normalizeHeaderKey('validee');
  };
  const scopedRows = useMemo(() => {
    const userEmail = String(agent?.email || '').trim().toLowerCase();
    const userRegion = normalizeHeaderKey(String(agent?.REGION || ''));
    const hasScopedVisibility = canViewOwnCotations || canViewRegionCotations || canViewAllCotations;
    return rows.filter((row) => {
      if (!hasScopedVisibility) return true; // backward compatibility
      if (canViewAllCotations) return true;
      const managerEmail = String(row.gestionnaire_cotation || '').trim().toLowerCase();
      const rowRegion = normalizeHeaderKey(String(row.Region || row.region || ''));
      const ownMatch = canViewOwnCotations && Boolean(userEmail) && managerEmail === userEmail;
      const regionMatch = canViewRegionCotations && Boolean(userRegion) && rowRegion === userRegion;
      return ownMatch || regionMatch;
    });
  }, [rows, agent?.email, agent?.REGION, canViewOwnCotations, canViewRegionCotations, canViewAllCotations]);
  const isWonStatus = (value?: string) => {
    const key = normalizeHeaderKey(String(value || ''));
    return key.includes('gagn');
  };
  const closeSubmitValidationPanel = () => {
    if (submittingWithValidation) return;
    setClosingSubmitValidationPanel(true);
    setTimeout(() => {
      setShowSubmitValidationPanel(false);
      setClosingSubmitValidationPanel(false);
    }, 220);
  };
  const closeRejectValidationPanel = () => {
    if (submittingReject) return;
    setClosingRejectValidationPanel(true);
    setTimeout(() => {
      setShowRejectValidationPanel(false);
      setClosingRejectValidationPanel(false);
    }, 220);
  };
  const getStatusBadgeClass = (status?: string) => {
    const key = normalizeHeaderKey(String(status || ''));
    if (!key || key === normalizeHeaderKey('draft')) return 'bg-slate-600 text-white';
    if (key === normalizeHeaderKey('todo') || key === normalizeHeaderKey('to do')) return 'bg-indigo-600 text-white';
    if (key.includes('rejet')) return 'bg-rose-600 text-white';
    if (key.includes(normalizeHeaderKey('en attente validation niveau 1'))) return 'bg-amber-500 text-white';
    if (key.includes(normalizeHeaderKey('en attente validation niveau 2'))) return 'bg-orange-500 text-white';
    if (key === normalizeHeaderKey('validée') || key === normalizeHeaderKey('validee')) return 'bg-blue-600 text-white';
    if (key.includes('gagn')) return 'bg-emerald-600 text-white';
    if (key.includes('annul')) return 'bg-zinc-600 text-white';
    if (key.includes('soumise')) return 'bg-indigo-600 text-white';
    return 'bg-gray-600 text-white';
  };

  const notifyByEmail = useCallback(async (
    eventType: 'soumission' | 'rejet' | 'validation' | 'gagnee',
    row: Cotation,
    extra?: { recipients?: string[]; rejectReason?: string }
  ) => {
    if (!sendEmailNotifications) return;

    const managerEmail = String(row.gestionnaire_cotation || '').trim().toLowerCase();
    const lvl1Email = extractValidatorEmail(row.validation_commercial);
    const lvl2Email = extractValidatorEmail(row.validation_dg);
    const eventRecipients =
      extra?.recipients && extra.recipients.length > 0
        ? dedupeEmails(extra.recipients)
        : eventType === 'rejet' || eventType === 'validation'
          ? dedupeEmails([managerEmail])
          : eventType === 'gagnee'
            ? dedupeEmails([managerEmail, lvl1Email, lvl2Email])
            : [];
    if (eventRecipients.length === 0) return;

    const activePreviewMatchesRow = Boolean(previewRow?.id && row?.id && String(previewRow.id) === String(row.id));
    const linesFromStored = [
      ...parseStoredQuotationLines(row.debours),
      ...parseStoredQuotationLines(row.prestations),
    ].map((line) => recomputeQuotationRow(line));
    const lines = linesFromStored.length > 0
      ? linesFromStored
      : (activePreviewMatchesRow ? previewQuotationDetails.map((line) => recomputeQuotationRow(line)) : []);
    const vente = lines.reduce((sum, line) => sum + (Number.isFinite(line.ttc) ? line.ttc : 0), 0);
    const achat = lines.reduce(
      (sum, line) =>
        sum +
        (Number.isFinite(line.buy) ? line.buy : 0) +
        (Number.isFinite(line.vatBuy) ? line.vatBuy : 0),
      0
    );
    const marge = vente - achat;
    const margePct = vente > 0 ? (marge / vente) * 100 : 0;
    const clientPayload = parseClientField(row.client);
    const clientName = String(clientPayload.client_name || row.client || '').trim() || '-';
    const scopeValue = String(row.Scope || (row as any).scope || previewRow?.Scope || (previewRow as any)?.scope || '').trim() || '-';
    const managerValue = String(row.gestionnaire_cotation || previewRow?.gestionnaire_cotation || '').trim() || '-';
    const modeTransportValue = String((row as any)['mode de transport'] || (previewRow as any)?.['mode de transport'] || '').trim() || '-';
    const referenceEmailValue = String((row as any)['Réference mail'] || (previewRow as any)?.['Réference mail'] || '').trim() || '-';
    const submissionTime = eventType === 'soumission' ? new Date().toISOString() : undefined;
    const validationTime = eventType === 'validation' ? new Date().toISOString() : undefined;
    const validatorName = eventType === 'rejet' ? String(agent?.Nom || agent?.email || '').trim() : undefined;
    const logoUrl = typeof window !== 'undefined' ? new URL(logo2, window.location.origin).toString() : '';

    try {
      await sendCotationNotification({
        eventType,
        cotationId: row.id,
        cotationCode: row.code,
        statut: row.statut,
        client: clientName,
        scope: scopeValue,
        gestionnaire: managerValue,
        modeTransport: modeTransportValue,
        referenceEmail: referenceEmailValue,
        vente,
        achat,
        marge,
        margePct,
        submissionTime,
        validationTime,
        validatorName,
        logoUrl,
        actorEmail: agent?.email,
        actorName: agent?.Nom,
        managerEmail,
        validatorLevel1Email: lvl1Email,
        validatorLevel2Email: lvl2Email,
        recipients: eventRecipients,
        rejectReason: extra?.rejectReason,
      });
    } catch (error) {
      console.warn('Notification email non envoyée:', error);
      Swal.fire(
        'Notification email',
        "L'action est enregistrée, mais l'email n'a pas pu être envoyé.",
        'warning'
      );
    }
  }, [sendEmailNotifications, agent?.email, agent?.Nom]);
  const parseRejectionHistory = (raw: unknown): RejectionHistoryEntry[] => {
    if (!raw) return [];
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((entry: any) => ({
          rejected_at: String(entry?.rejected_at || ''),
          validator_email: String(entry?.validator_email || ''),
          validator_name: String(entry?.validator_name || ''),
          reason: String(entry?.reason || ''),
        }))
        .filter((entry) => entry.reason.trim().length > 0);
    } catch {
      return [];
    }
  };
  const showCreateFinancialSheetAction = activeMenu === 'ao-cotations-gagnee';

  const parsePermissionPayload = (raw: unknown): Record<string, unknown> | null => {
    if (!raw) return null;
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };

  const permissionAllows = (payload: unknown, menuKey: string, actionKey: string): boolean => {
    const node = parsePermissionPayload(payload);
    if (!node) return false;
    const toBool = (value: unknown) => {
      if (value === true || value === 1) return true;
      if (typeof value === 'string') {
        const key = value.trim().toLowerCase();
        return key === 'true' || key === '1' || key === 'yes' || key === 'oui';
      }
      return false;
    };
    const walk = (obj: Record<string, unknown>): boolean => {
      for (const [key, value] of Object.entries(obj)) {
        if (key.toLowerCase() === menuKey.toLowerCase() && value && typeof value === 'object') {
          for (const [action, allowed] of Object.entries(value as Record<string, unknown>)) {
            if (action.toLowerCase() === actionKey.toLowerCase() && toBool(allowed)) return true;
          }
        }
        if (value && typeof value === 'object' && walk(value as Record<string, unknown>)) return true;
      }
      return false;
    };
    return walk(node);
  };

  const permissionAllowsAny = (payload: unknown, menuKeys: string[], actionKeys: string[]): boolean =>
    menuKeys.some((menuKey) => actionKeys.some((actionKey) => permissionAllows(payload, menuKey, actionKey)));

  const COTATION_VALIDATION_MENUS = ['ao-cotations', 'ao-cotation', 'paramettre'];
  const REGIONAL_VALIDATION_MENUS = ['dr_ouest', 'dr_est', 'dr_sud'];

  const isCommercialValidator = (permissionPayload: unknown): boolean =>
    permissionAllowsAny(permissionPayload, COTATION_VALIDATION_MENUS, ['valider_niveau_1']) ||
    permissionAllowsAny(permissionPayload, REGIONAL_VALIDATION_MENUS, ['valider_niveau_1']);

  const isDgValidator = (permissionPayload: unknown): boolean =>
    permissionAllowsAny(permissionPayload, COTATION_VALIDATION_MENUS, ['valider_niveau_2']) ||
    permissionAllowsAny(permissionPayload, ['dg_tout'], ['valider_niveau_2']);

  // Chargement principal de la grille.
  const fetchRows = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('cotation')
        .select('*')
        .order('id', { ascending: false });
      if (error) throw error;
      setRows((data || []) as Cotation[]);
    } catch (error: any) {
      setRows([]);
      Swal.fire('Erreur', error?.message || 'Impossible de charger les cotations', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Chargement initial des cotations.
  useEffect(() => {
    if (isCreateOnlyEntry) {
      setRows([]);
      setLoading(false);
      return;
    }
    fetchRows();
  }, [isCreateOnlyEntry]);

  // Chargement des options de formulaire (selects) + mapping email -> nom.
  useEffect(() => {
    const loadOptions = async () => {
      const [{ data: services }, { data: clients }, { data: natures }, { data: agents }, { data: regions }] = await Promise.all([
        supabase.from('services').select('name').order('name', { ascending: true }),
        supabase.from('clients').select('nom').order('nom', { ascending: true }),
        supabase.from('categorie_nature').select('nature').order('nature', { ascending: true }),
        supabase.from('AGENTS').select('email, Nom, REGION').order('email', { ascending: true }),
        supabase.from('regions').select('designation').order('designation', { ascending: true }),
      ]);
      setServiceOptions((services || []).map((item: any) => String(item.name)).filter(Boolean));
      setClientOptions((clients || []).map((item: any) => String(item.nom)).filter(Boolean));
      setNatureOptions((natures || []).map((item: any) => String(item.nature)).filter(Boolean));
      setAgentOptions((agents || []).map((item: any) => String(item.email)).filter(Boolean));
      setRegionOptions((regions || []).map((item: any) => String(item.designation)).filter(Boolean));
      const nextMap: Record<string, string> = {};
      (agents || []).forEach((item: any) => {
        const email = String(item.email || '').trim().toLowerCase();
        const name = String(item.Nom || '').trim();
        if (email) nextMap[email] = name || String(item.email || '');
      });
      setAgentNameByEmail(nextMap);
      const byRegion = (agents || []).reduce<Record<string, string[]>>((acc, item: any) => {
        const region = String(item.REGION || '').trim();
        const email = String(item.email || '').trim();
        if (!region || !email) return acc;
        if (!acc[region]) acc[region] = [];
        if (!acc[region].includes(email)) acc[region].push(email);
        return acc;
      }, {});
      setAgentOptionsByRegion(byRegion);
    };
    void loadOptions();
  }, []);

  // Generation du prochain code cotation (SGL-XXXX-YY) basee sur la base (dernier enregistre).
  const getNextCotationCode = useCallback(async () => {
    const currentYear = String(new Date().getFullYear()).slice(-2);
    let maxSequence = 0;
    const pattern = new RegExp(`^SGL-(\\d+)-${currentYear}$`, 'i');
    try {
      const { data, error } = await supabase
        .from('cotation')
        .select('code')
        .ilike('code', `SGL-%-${currentYear}`)
        .order('id', { ascending: false })
        .limit(5000);
      if (error) throw error;
      (data || []).forEach((row: any) => {
        const match = String(row?.code || '').match(pattern);
        if (!match) return;
        const seq = Number(match[1] || 0);
        if (seq > maxSequence) maxSequence = seq;
      });
    } catch {
      // Fallback local si la lecture DB echoue.
      rows.forEach((row) => {
        const match = String(row.code || '').match(pattern);
        if (!match) return;
        const seq = Number(match[1] || 0);
        if (seq > maxSequence) maxSequence = seq;
      });
    }
    const nextSequence = String(maxSequence + 1).padStart(4, '0');
    return `SGL-${nextSequence}-${currentYear}`;
  }, [rows]);

  const parseStoredFiles = (value?: string) => {
    if (!value) return [] as string[];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
    } catch {
      return value.split(',').map((item) => item.trim()).filter(Boolean);
    }
  };

  const mergeFiles = (incoming: File[]) => {
    setSelectedFiles((prev) => {
      const existingKeys = new Set(prev.map((file) => `${file.name}-${file.size}-${file.lastModified}`));
      const next = [...prev];
      incoming.forEach((file) => {
        const key = `${file.name}-${file.size}-${file.lastModified}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          next.push(file);
        }
      });
      return next;
    });
  };

  const getFileDisplayName = (pathOrName: string) => {
    const chunks = String(pathOrName).split('/');
    return chunks[chunks.length - 1] || pathOrName;
  };

  const sanitizeFileName = (rawName: string) => {
    const cleaned = rawName
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9._-]/g, '');
    return cleaned || `file_${Date.now()}`;
  };

  // Ajout rapide d'une option depuis le formulaire (region/service/categorie).
  const quickAddOption = async (table: string, column: string, label: string) => {
    if (!canQuickAdd) return;
    const { value } = await Swal.fire({
      title: `Ajouter ${label}`,
      input: 'text',
      inputPlaceholder: `Saisir ${label.toLowerCase()}`,
      showCancelButton: true,
      confirmButtonText: 'Ajouter',
      cancelButtonText: 'Annuler',
    });
    const nextValue = String(value || '').trim();
    if (!nextValue) return;
    const payload: Record<string, unknown> = { [column]: nextValue };
    if (table === 'regions') payload.ville = '';
    if (table === 'services') payload.code = nextValue.slice(0, 10).toUpperCase();
    if (table === 'services') payload.created_by = agent?.email || null;
    if (table === 'regions') payload.created_by = agent?.email || null;
    if (table === 'categorie_nature') payload.created_by = agent?.email || null;

    const { error } = await supabase.from(table).insert(payload);
    if (error) {
      Swal.fire('Erreur', error.message, 'error');
      return;
    }
    Swal.fire('Succès', `${label} ajouté.`, 'success');
    if (table === 'regions') {
      const { data } = await supabase.from('regions').select('designation').order('designation', { ascending: true });
      setRegionOptions((data || []).map((item: any) => String(item.designation)).filter(Boolean));
    }
    if (table === 'services') {
      const { data } = await supabase.from('services').select('name').order('name', { ascending: true });
      setServiceOptions((data || []).map((item: any) => String(item.name)).filter(Boolean));
    }
    if (table === 'categorie_nature') {
      const { data } = await supabase.from('categorie_nature').select('nature').order('nature', { ascending: true });
      setNatureOptions((data || []).map((item: any) => String(item.nature)).filter(Boolean));
    }
  };

  // Construction dynamique des onglets region.
  const regionTabs = useMemo(() => {
    const fromRows = rows
      .map((row) => String(row.Region || row.region || '').trim())
      .filter(Boolean);
    const allRegions = Array.from(new Set([...regionOptions, ...fromRows])).filter(Boolean);
    return ['all', ...allRegions];
  }, [rows, regionOptions]);

  // Filtrage combine: recherche texte + region active.
  const filteredRows = useMemo(() => {
    const q = search.toLowerCase().trim();
    const statusByMenu: Record<string, string[]> = {
      'ao-cotations-demande': ['todo', 'to do'],
      'ao-cotations-draft': ['draft', ''],
      'ao-cotations-en-attente-validation': ['en attente validation niveau 1', 'en attente validation niveau 2', 'rejetée', 'rejetee'],
      'ao-cotations-validee': ['validée', 'validee', 'soumise'],
      'ao-cotations-annulee': ['annulée', 'annulee'],
      'ao-cotations-gagnee': ['gagné', 'gagne', 'gagnée', 'gagnee'],
    };
    const allowedStatuses = statusByMenu[activeMenu];
    return scopedRows.filter((row) => {
      const rowRegion = String(row.Region || row.region || '').trim();
      const matchRegion = selectedRegion === 'all' || rowRegion === selectedRegion;
      if (!matchRegion) return false;
      const normalizedStatus = String(row.statut || '').trim().toLowerCase();
      if (activeMenu === 'ao-cotations-all' && normalizedStatus === 'template') {
        return false;
      }
      if (allowedStatuses) {
        const isDraftMenu = activeMenu === 'ao-cotations-draft';
        const matchStatus = isDraftMenu
          ? normalizedStatus === 'draft' || normalizedStatus === ''
          : allowedStatuses.includes(normalizedStatus);
        if (!matchStatus) return false;
      }
      if (!q) return true;
      return [row.code, getClientDisplayName(row.client), row.Scope, row.service_vendu, row['Réference mail'], row.gestionnaire_cotation]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    });
  }, [scopedRows, search, selectedRegion, activeMenu]);

  // Base de comptage des onglets region: applique les filtres globaux
  // (statut via sous-menu + recherche), sans appliquer la region active.
  const rowsForRegionCounters = useMemo(() => {
    const q = search.toLowerCase().trim();
    const statusByMenu: Record<string, string[]> = {
      'ao-cotations-demande': ['todo', 'to do'],
      'ao-cotations-draft': ['draft', ''],
      'ao-cotations-en-attente-validation': ['en attente validation niveau 1', 'en attente validation niveau 2', 'rejetée', 'rejetee'],
      'ao-cotations-validee': ['validée', 'validee', 'soumise'],
      'ao-cotations-annulee': ['annulée', 'annulee'],
      'ao-cotations-gagnee': ['gagné', 'gagne', 'gagnée', 'gagnee'],
    };
    const allowedStatuses = statusByMenu[activeMenu];
    return scopedRows.filter((row) => {
      const normalizedStatus = String(row.statut || '').trim().toLowerCase();
      if (activeMenu === 'ao-cotations-all' && normalizedStatus === 'template') {
        return false;
      }
      if (allowedStatuses) {
        const isDraftMenu = activeMenu === 'ao-cotations-draft';
        const matchStatus = isDraftMenu
          ? normalizedStatus === 'draft' || normalizedStatus === ''
          : allowedStatuses.includes(normalizedStatus);
        if (!matchStatus) return false;
      }
      if (!q) return true;
      return [row.code, getClientDisplayName(row.client), row.Scope, row.service_vendu, row['Réference mail'], row.gestionnaire_cotation]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [scopedRows, search, activeMenu]);

  const getPreparedByLabel = (preparedBy?: string) => {
    const rawValue = String(preparedBy || '').trim();
    if (!rawValue) return '-';
    return agentNameByEmail[rawValue.toLowerCase()] || rawValue;
  };

  const parsePocFromClient = (value?: string) => {
    const parsed = parseClientField(value);
    if (!parsed.poc_name && !parsed.poc_email && !parsed.poc_phone) return null;
    return {
      poc_name: String(parsed.poc_name || ''),
      poc_phone: String(parsed.poc_phone || ''),
      poc_email: String(parsed.poc_email || ''),
    };
  };

  // Ouverture du formulaire en mode creation.
  const openCreateModal = async () => {
    setEditInfoOnlyMode(false);
    setCreateFromTemplate(false);
    setIsDuplicateCreation(false);
    setEditingRow(null);
    const generatedCode = await getNextCotationCode();
    setNextCode(generatedCode);
    setSelectedFiles([]);
    setSelectedPocId(null);
    setClientPocOptions([]);
    setForm({
      ...EMPTY_FORM,
      code: generatedCode,
      Region: String(agent?.REGION || '').trim(),
      gestionnaire_cotation: String(agent?.email || '').trim(),
      date_reception: nowDateTimeLocalValue(),
    });
    setModalMode('create');
  };

  useEffect(() => {
    if (!(autoOpenCreate && modalMode === null && !hasAutoOpenedNewModal)) return;
    let cancelled = false;
    const openAutoCreate = async () => {
      const generatedCode = await getNextCotationCode();
      if (cancelled) return;
      let prefill: Partial<Cotation> & { duplicate_source?: string } = {};
      try {
        const raw = sessionStorage.getItem(DUPLICATE_PREFILL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            prefill = parsed as Partial<Cotation> & { duplicate_source?: string };
          }
        }
      } catch {
        // Ignore invalid storage payload
      }
      const duplicateSource = String(prefill.duplicate_source || '').trim().toLowerCase();
      const isTemplateDuplicate = duplicateSource === 'template';
      setCreateFromTemplate(isTemplateDuplicate);
      setIsDuplicateCreation(isTemplateDuplicate);
      setEditingRow(null);
      const nextCode = String(prefill.code || generatedCode || '').trim() || generatedCode;
      setNextCode(nextCode);
      setSelectedFiles([]);
      setForm({
        ...EMPTY_FORM,
        ...prefill,
        code: nextCode,
        Region: String((prefill as any).Region || (prefill as any).region || agent?.REGION || '').trim(),
        gestionnaire_cotation: String((prefill as any).gestionnaire_cotation || agent?.email || '').trim(),
        date_reception: String((prefill as any).date_reception || '').trim() || nowDateTimeLocalValue(),
      });
      setModalMode('create');
      setHasAutoOpenedNewModal(true);
    };
    void openAutoCreate();
    return () => {
      cancelled = true;
    };
  }, [autoOpenCreate, modalMode, hasAutoOpenedNewModal, getNextCotationCode, agent?.REGION, agent?.email]);

  useEffect(() => {
    if (!hasAutoOpenedNewModal) return;
    try {
      sessionStorage.removeItem(DUPLICATE_PREFILL_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup issues
    }
  }, [hasAutoOpenedNewModal]);

  useEffect(() => {
    if (!autoOpenCreate && hasAutoOpenedNewModal) {
      setHasAutoOpenedNewModal(false);
    }
  }, [autoOpenCreate, hasAutoOpenedNewModal]);

  // Ouverture du formulaire en mode edition.
  const openEditModal = (row: Cotation, infoOnly = false) => {
    if (!canMutateCotation(row)) {
      Swal.fire('Info', "Cette cotation est en attente de validation et ne peut pas être modifiée.", 'info');
      return;
    }
    setEditInfoOnlyMode(infoOnly);
    setCreateFromTemplate(false);
    setIsDuplicateCreation(false);
    setEditingRow(row);
    setForm({
      ...EMPTY_FORM,
      ...row,
      client: getClientDisplayName(row.client) || '',
      Scope: row.Scope || row.scope || '',
      Region: row.Region || row.region || '',
      Deadline: row.Deadline || row.deadline || '',
      Langue: row.Langue || row.langue || '',
      date_reception: row.created_at ? toDateTimeLocalValue(row.created_at) : nowDateTimeLocalValue(),
    });
    setNextCode(row.code || '');
    setSelectedFiles([]);
    const rowPoc = parsePocFromClient(row.client);
    if (rowPoc?.poc_name) {
      setClientPocOptions([{ id: -1, nom_complet: rowPoc.poc_name, email: rowPoc.poc_email, contact: rowPoc.poc_phone }]);
      setSelectedPocId(-1);
    } else {
      setClientPocOptions([]);
      setSelectedPocId(null);
    }
    setModalMode('edit');
  };

  const openViewDetails = (row: Cotation) => {
    setPreviewClientAddress('');
    setPreviewPocOptions([]);
    setPreviewSelectedPocId(null);
    setPreviewEditMode(false);
    setPreviewRow(row);
  };

  useEffect(() => {
    const target = String(focusCotationCode || '').trim();
    if (!target || loading || rows.length === 0) return;
    if (consumedDeepLinkCotationRef.current === target.toLowerCase()) return;
    const row = rows.find((item) => String(item.code || '').trim().toLowerCase() === target.toLowerCase());
    if (!row) return;
    consumedDeepLinkCotationRef.current = target.toLowerCase();
    openViewDetails(row);
    const url = new URL(window.location.href);
    url.searchParams.delete('openCotation');
    window.history.replaceState({}, '', url.toString());
  }, [focusCotationCode, rows, loading]);

  const closePreview = () => {
    setPreviewRow(null);
    setPreviewClientAddress('');
    setPreviewPocOptions([]);
    setPreviewSelectedPocId(null);
    setPreviewEditMode(false);
    setPreviewCargoHeaders([]);
    setPreviewQuotationDetails([]);
    setShowAddLibelleModal(false);
    setLoadingAddLibelleOptions(false);
    setAvailableAddLibelleOptions([]);
    setSelectedAddLibelleIds([]);
    setPreviewTerminalValues([]);
    setPreviewTerminalOptions([]);
    setPreviewUomOptions([]);
    setPreviewUomSymbolByUom({});
    setPreviewHeaderLinkOptions([]);
    setPreviewNoteSections([]);
    setShowAddNoteModal(false);
    setPreviewAvailableNotesByType({});
    setSelectedPreviewNoteKeys([]);
    setLoadingPreviewQuotationDetails(false);
    setPreviewCbmComputation(null);
    setShowCbmModal(false);
  };

  const resolveLinkedHeaderQtyFromHeaders = useCallback((headers: CargoHeaderEntry[], linkedHeader?: string) => {
    const key = normalizeHeaderKey(linkedHeader);
    if (!key) return 1;
    const targetSemantic = detectHeaderSemantic(linkedHeader);
    const targetTokens = tokenizeHeaderKey(linkedHeader);
    const normalizedHeaders = headers.map((header) => ({
      header,
      fr: normalizeHeaderKey(header.designation_fr),
      en: normalizeHeaderKey(header.designation_en),
      semantic: detectHeaderSemantic(`${header.designation_fr || ''} ${header.designation_en || ''}`),
      tokens: Array.from(new Set([...tokenizeHeaderKey(header.designation_fr), ...tokenizeHeaderKey(header.designation_en)])),
    }));
    const directMatch = normalizedHeaders.find(({ fr, en }) =>
      fr === key || en === key || fr.includes(key) || key.includes(fr) || en.includes(key) || key.includes(en)
    );
    if (directMatch) {
      const parsed = parseNumericHeaderValue(directMatch.header.value);
      if (parsed > 0) return parsed;
    }

    // Matching semantique: utile si linkedHeader varie de langue/format.
    const semanticCandidates =
      targetSemantic === 'weight'
        ? normalizedHeaders.filter(({ semantic }) => semantic === 'gross_weight' || semantic === 'weight' || semantic === 'net_weight')
        : targetSemantic === 'unknown'
          ? []
          : normalizedHeaders.filter(({ semantic }) => semantic === targetSemantic);
    if (semanticCandidates.length > 0) {
      const bestSemantic = semanticCandidates
        .map((candidate) => {
          const overlap = targetTokens.filter((token) => candidate.tokens.includes(token)).length;
          const startsWith = candidate.tokens.some((token) => key.startsWith(token) || token.startsWith(key)) ? 1 : 0;
          const score = overlap * 10 + startsWith;
          return { candidate, score };
        })
        .sort((a, b) => b.score - a.score)[0]?.candidate;
      const semanticValue = parseNumericHeaderValue(bestSemantic?.header.value);
      if (semanticValue > 0) return semanticValue;
    }

    // Quand le libelle pointe vers "poids/weight" sans precision, prioriser brut/gross avant net.
    const isGenericWeightKey = key.includes('poids') || key.includes('weight') || key.includes('kg') || key.includes('kilogram');
    if (isGenericWeightKey) {
      const grossMatch = normalizedHeaders.find(({ fr, en }) =>
        fr.includes('poids brut') ||
        en.includes('gross weight') ||
        en.includes('gross wt') ||
        en.includes('brut weight')
      );
      const netMatch = normalizedHeaders.find(({ fr, en }) =>
        fr.includes('poids net') ||
        en.includes('net weight') ||
        en.includes('net wt')
      );
      const grossValue = parseNumericHeaderValue(grossMatch?.header.value);
      if (grossValue > 0) return grossValue;
      const netValue = parseNumericHeaderValue(netMatch?.header.value);
      if (netValue > 0) return netValue;
    }

    // Fallback tokenise: prend le header qui partage le plus de tokens.
    if (targetTokens.length > 0) {
      const bestTokenMatch = normalizedHeaders
        .map((candidate) => ({
          candidate,
          overlap: targetTokens.filter((token) => candidate.tokens.includes(token)).length,
        }))
        .filter((item) => item.overlap > 0)
        .sort((a, b) => b.overlap - a.overlap)[0]?.candidate;
      const tokenValue = parseNumericHeaderValue(bestTokenMatch?.header.value);
      if (tokenValue > 0) return tokenValue;
    }
    return 1;
  }, []);

  const resolveLinkedHeaderQty = useCallback(
    (linkedHeader?: string) => resolveLinkedHeaderQtyFromHeaders(previewCargoHeaders, linkedHeader),
    [previewCargoHeaders, resolveLinkedHeaderQtyFromHeaders]
  );

  const loadUomLookup = useCallback(async (): Promise<UomLookup> => {
    const { data } = await supabase.from('uom').select('uom, symbole').order('uom', { ascending: true });
    const values = (data || []).map((item: any) => String(item.uom || '').trim()).filter(Boolean);
    const symbolByUom: Record<string, string> = {};
    (data || []).forEach((item: any) => {
      const uom = String(item.uom || '').trim();
      const symbol = String(item.symbole || '').trim();
      if (uom) symbolByUom[uom.toLowerCase()] = symbol;
    });
    return { values, symbolByUom };
  }, []);

  const parseStoredQuotationLines = (raw?: string | null): QuotationDetailLine[] => {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      const unpacked = Array.isArray(parsed)
        ? parsed.flatMap((entry: any) => (Array.isArray(entry?.items) ? entry.items : [entry]))
        : [];
      return unpacked
        .map((item: any) => ({
          id: item?.id,
          category: String(item?.category || 'Sans categorie'),
          category_fr: String(item?.category_fr || item?.category || 'Sans categorie'),
          category_en: item?.category_en ? String(item.category_en) : undefined,
          designation: String(item?.designation || '-'),
          designation_en: item?.designation_en ? String(item.designation_en) : undefined,
          unit: String(item?.unit || '-'),
          uomSymbol: item?.uomSymbol ? String(item.uomSymbol) : undefined,
          hasVat: Boolean(item?.hasVat),
          qty: Number(item?.qty || 0),
          up: Number(item?.up || 0),
          totalHt: Number(item?.totalHt || 0),
          vat: Number(item?.vat || 0),
          ttc: Number(item?.ttc || 0),
          upBuy: Number(item?.upBuy || 0),
          buy: Number(item?.buy || 0),
          vatBuy: Number(item?.vatBuy || 0),
          marge: Number(item?.marge || 0),
          linkedHeader: item?.linkedHeader ? String(item.linkedHeader) : undefined,
          terminalIds: Array.isArray(item?.terminalIds) ? item.terminalIds.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n)) : [],
          orderInCotation: Number.isFinite(Number(item?.orderInCotation)) ? Number(item.orderInCotation) : undefined,
        }))
        .filter((line) => line.designation);
    } catch {
      return [];
    }
  };

  const rowFinancials = useMemo(() => {
    const compute = (row: Cotation) => {
      const lines = [
        ...parseStoredQuotationLines(row.debours),
        ...parseStoredQuotationLines(row.prestations),
      ].map((line) => recomputeQuotationRow(line));
      const vente = lines.reduce((sum, line) => sum + (Number.isFinite(line.ttc) ? line.ttc : 0), 0);
      const achat = lines.reduce(
        (sum, line) =>
          sum +
          (Number.isFinite(line.buy) ? line.buy : 0) +
          (Number.isFinite(line.vatBuy) ? line.vatBuy : 0),
        0
      );
      const marge = vente - achat;
      const margePct = vente > 0 ? (marge / vente) * 100 : 0;
      return { vente, achat, margePct };
    };
    return new Map(
      rows.map((row, index) => [String(row.id ?? row.code ?? index), compute(row)])
    );
  }, [rows]);

  const formatMoneyCell = (value: number) =>
    value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatPercentCell = (value: number) =>
    `${value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

  const parseHeadersForQty = useCallback((rawHeaders: unknown): CargoHeaderEntry[] => {
    if (!rawHeaders) return [];
    try {
      const parsed = typeof rawHeaders === 'string' ? JSON.parse(rawHeaders) : rawHeaders;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((item) => ({
          id: item?.id,
          designation_fr: String(item?.designation_fr || item?.designation_en || '').trim(),
          designation_en: item?.designation_en ? String(item.designation_en).trim() : '',
          type_du_champs: item?.type_du_champs ? String(item.type_du_champs).trim() : '',
          option: item?.option ? String(item.option).trim() : '',
          value: item?.value ? String(item.value) : '',
        }))
        .filter((item) => item.designation_fr);
    } catch {
      return [];
    }
  }, []);

  const loadLibellesForPreviewRow = useCallback(
    async (row: Cotation, options?: { preferStoredLayout?: boolean; applyCriteriaFilter?: boolean }) => {
    const modeTransport = String(row['mode de transport'] || '').trim();
    const mouvement = String(row.mouvement || '').trim();
    const terminalName = String(row.terminale || '').trim();
    const { data: terminalsData } = await supabase
      .from('terminaux')
      .select('id, designation, mode_transport')
      .order('designation', { ascending: true });
    const terminalValues = (terminalsData || []).map((item: any) => String(item.designation || '')).filter(Boolean);
    const terminalOptions = (terminalsData || []).map((item: any) => ({
      id: Number(item.id),
      designation: String(item.designation || ''),
      mode_transport: String(item.mode_transport || ''),
    }));
    const selectedTerminalId = terminalName
      ? Number((terminalsData || []).find((item: any) => String(item.designation || '').trim().toLowerCase() === terminalName.toLowerCase())?.id || 0) || null
      : null;
    const primaryResponse = await supabase
      .from('libelle')
      .select('*')
      .order('id', { ascending: true });
    const { data: categoriesData } = await supabase
      .from('categorie_libelle')
      .select('categorie, categorie_eng, type');
    const data = primaryResponse.data as Array<Record<string, unknown>> | null;
    const error = primaryResponse.error;
    if (error) {
      const uomLookup = await loadUomLookup();
      return { terminalValues, terminalOptions, mapped: [] as QuotationDetailLine[], uomLookup };
    }

    const normalizedMode = normalizeHeaderKey(modeTransport);
    const normalizedMouvement = normalizeHeaderKey(mouvement);
    const expandModeAliases = (raw: string) => {
      const key = normalizeHeaderKey(raw);
      const aliases = new Set<string>([key]);
      if (key.includes('aer') || key.includes('air')) {
        aliases.add('aerien');
        aliases.add('air');
        aliases.add('airfreight');
      }
      if (key.includes('mar') || key.includes('sea') || key.includes('ocean')) {
        aliases.add('maritime');
        aliases.add('sea');
        aliases.add('seafreight');
        aliases.add('oceanfreight');
      }
      if (key.includes('rout') || key.includes('road') || key.includes('truck')) {
        aliases.add('routier');
        aliases.add('road');
      }
      return Array.from(aliases).filter(Boolean);
    };
    const expandMouvementAliases = (raw: string) => {
      const key = normalizeHeaderKey(raw);
      const aliases = new Set<string>([key]);
      if (key.includes('import')) {
        aliases.add('import');
        aliases.add('importation');
      }
      if (key.includes('export')) {
        aliases.add('export');
        aliases.add('exportation');
      }
      if (key.includes('domest')) {
        aliases.add('domestique');
        aliases.add('local');
      }
      return Array.from(aliases).filter(Boolean);
    };
    const selectedModeAliases = expandModeAliases(modeTransport);
    const selectedMouvementAliases = expandMouvementAliases(mouvement);
    const filteredByModeAndMouvement = (data || []).filter((item: any) => {
      const rowMode = normalizeHeaderKey(String(item.mode_transport || ''));
      const rowMouvement = normalizeHeaderKey(String(item.mouvement || ''));
      // Les champs vides côté libellé signifient "applicable à tous".
      const modeMatches = !normalizedMode || !rowMode || selectedModeAliases.some((selectedMode) =>
        rowMode === selectedMode ||
        rowMode.includes(selectedMode) ||
        selectedMode.includes(rowMode)
      );
      const mouvementMatches = !normalizedMouvement || !rowMouvement || selectedMouvementAliases.some((selectedMouvement) =>
        rowMouvement === selectedMouvement ||
        rowMouvement.includes(selectedMouvement) ||
        selectedMouvement.includes(rowMouvement)
      );
      return modeMatches && mouvementMatches;
    });

    const filteredByTerminal = filteredByModeAndMouvement.filter((item: any) => {
      if (!selectedTerminalId) return true;
      const idsFromArray = Array.isArray(item.terminaux_ids)
        ? item.terminaux_ids
        : typeof item.terminaux_ids === 'string' && item.terminaux_ids.trim()
          ? (() => {
              try {
                const parsed = JSON.parse(item.terminaux_ids);
                return Array.isArray(parsed) ? parsed : [];
              } catch {
                return [];
              }
            })()
          : [];
      const idsFromText = typeof item.terminaux_id_text === 'string' && item.terminaux_id_text.trim()
        ? (() => {
            try {
              const parsed = JSON.parse(item.terminaux_id_text);
              if (Array.isArray(parsed)) return parsed;
            } catch {
              // fallback CSV format
            }
            return String(item.terminaux_id_text)
              .split(',')
              .map((value: string) => value.trim())
              .filter(Boolean);
          })()
        : [];
      const ids = [...idsFromArray, ...idsFromText].map((value: any) => Number(value)).filter((n: number) => Number.isFinite(n));
      return ids.length === 0 || ids.includes(selectedTerminalId);
    });

    const categoryEnByFr = new Map<string, string>();
    const categoryFrByAny = new Map<string, string>();
    const categoryTypeByAny = new Map<string, string>();
    (categoriesData || []).forEach((item: any) => {
      const fr = String(item.categorie || '').trim();
      const en = String(item.categorie_eng || '').trim();
      const type = String(item.type || '').trim();
      if (fr) {
        categoryEnByFr.set(fr.toLowerCase(), en);
        categoryFrByAny.set(fr.toLowerCase(), fr);
        if (type) categoryTypeByAny.set(fr.toLowerCase(), type);
      }
      if (en && fr) {
        categoryFrByAny.set(en.toLowerCase(), fr);
        if (type) categoryTypeByAny.set(en.toLowerCase(), type);
      }
    });

    const applyCriteriaFilter = options?.applyCriteriaFilter ?? true;
    const sourceRowsBase = applyCriteriaFilter
      ? (filteredByTerminal.length > 0 ? filteredByTerminal : filteredByModeAndMouvement)
      : (data || []);
    const sourceRows = sourceRowsBase.sort((a: any, b: any) => {
      const catA = String(a.Categorie || '');
      const catB = String(b.Categorie || '');
      if (catA !== catB) return catA.localeCompare(catB);
      const ordreA = Number(a.ordre ?? Number.MAX_SAFE_INTEGER);
      const ordreB = Number(b.ordre ?? Number.MAX_SAFE_INTEGER);
      if (ordreA !== ordreB) return ordreA - ordreB;
      return Number(a.id || 0) - Number(b.id || 0);
    });

    const parseTerminalIds = (item: any): number[] => {
      const idsFromArray = Array.isArray(item.terminaux_ids)
        ? item.terminaux_ids
        : typeof item.terminaux_ids === 'string' && item.terminaux_ids.trim()
          ? (() => {
              try {
                const parsed = JSON.parse(item.terminaux_ids);
                return Array.isArray(parsed) ? parsed : [];
              } catch {
                return [];
              }
            })()
          : [];
      const idsFromText = typeof item.terminaux_id_text === 'string' && item.terminaux_id_text.trim()
        ? (() => {
            try {
              const parsed = JSON.parse(item.terminaux_id_text);
              if (Array.isArray(parsed)) return parsed;
            } catch {
              // fallback CSV format
            }
            return String(item.terminaux_id_text).split(',').map((v: string) => v.trim()).filter(Boolean);
          })()
        : [];
      return [...idsFromArray, ...idsFromText].map((value: any) => Number(value)).filter((n: number) => Number.isFinite(n));
    };

    const uomLookup = await loadUomLookup();
    const headersForQty =
      previewCargoHeadersRef.current.length > 0
        ? previewCargoHeadersRef.current
        : parseHeadersForQty(row.headers);
    const mapped: QuotationDetailLine[] = sourceRows.map((item) => {
      const linkedHeader = String(item.linkedheader || '').trim();
      const qty = resolveLinkedHeaderQtyFromHeaders(headersForQty, linkedHeader);
      const up = Number(item.montant_vente || 0);
      const upBuy = Number(item.montant_achat || 0);
      const totalHt = up * qty;
      const buy = upBuy * qty;
      const hasVat = Boolean(item.tva);
      const vat = hasVat ? totalHt * 0.16 : 0;
      const vatBuy = hasVat ? buy * 0.16 : 0;
      const ttc = totalHt + vat;
      const marge = totalHt - buy;
      const rawCategory = String(item.Categorie || 'Sans categorie').trim();
      const categoryFr = categoryFrByAny.get(rawCategory.toLowerCase()) || rawCategory || 'Sans categorie';
      const categoryEn = categoryEnByFr.get(categoryFr.toLowerCase()) || categoryFr;
      const categoryType =
        categoryTypeByAny.get(rawCategory.toLowerCase()) ||
        categoryTypeByAny.get(categoryFr.toLowerCase()) ||
        'Débours';
      return {
        id: typeof item.id === 'number' || typeof item.id === 'string' ? item.id : undefined,
        category: categoryFr,
        category_fr: categoryFr,
        category_en: categoryEn,
        category_type: categoryType,
        designation: String(item.charge || '-'),
        designation_en: String(item.charge_en || item.designation_en || item.charge || '-'),
        unit: String(item.uom || '-'),
        uomSymbol: uomLookup.symbolByUom[String(item.uom || '').trim().toLowerCase()] || '',
        hasVat,
        qty,
        up,
        totalHt,
        vat,
        ttc,
        upBuy,
        buy,
        vatBuy,
        marge,
        linkedHeader,
        terminalIds: parseTerminalIds(item),
      };
    });
    const storedDebours = parseStoredQuotationLines(row.debours);
    const storedPrestations = parseStoredQuotationLines(row.prestations);
    const flatStored = [...storedDebours, ...storedPrestations];
    const storedWithGlobalOrder =
      flatStored.length > 0 &&
      flatStored.every((s) => typeof s.orderInCotation === 'number' && Number.isFinite(s.orderInCotation))
        ? flatStored
        : flatStored.map((s, idx) => ({ ...s, orderInCotation: idx }));
    const preferStoredLayout = options?.preferStoredLayout ?? true;
    const hasStoredLayout = preferStoredLayout && storedWithGlobalOrder.length > 0;
    const canSeedFromCatalog =
      isStructuredColumnEmpty(row.debours) &&
      isStructuredColumnEmpty(row.prestations) &&
      isStructuredColumnEmpty(row.headers) &&
      isStructuredColumnEmpty(row.note);
    const mappedById = new Map(mapped.map((line) => [String(line.id ?? ''), line]));
      const hydrateStoredLine = (saved: QuotationDetailLine): QuotationDetailLine => {
      const mappedLine = mappedById.get(String(saved.id ?? ''));
      const mergedLine = mappedLine ? { ...mappedLine, ...saved } : { ...saved };
      const linkedHeader = String(mergedLine.linkedHeader || '').trim();
      if (!linkedHeader) return recomputeQuotationRow(mergedLine);
      const qtyFromHeader = resolveLinkedHeaderQtyFromHeaders(headersForQty, linkedHeader);
      return recomputeQuotationRow({ ...mergedLine, linkedHeader, qty: qtyFromHeader });
    };
    const combined = hasStoredLayout
      ? storedWithGlobalOrder.map(hydrateStoredLine)
      : (preferStoredLayout ? (canSeedFromCatalog ? mapped : []) : mapped);
    const sortKey = (line: QuotationDetailLine) => {
      if (typeof line.orderInCotation === 'number' && Number.isFinite(line.orderInCotation)) return line.orderInCotation;
      const id = String(line.id ?? '');
      const mappedIdx = mapped.findIndex((m) => String(m.id ?? '') === id);
      return mappedIdx >= 0 ? mappedIdx : 9_000_000;
    };
    const sortedCombined = [...combined].sort((a, b) => {
      const ka = sortKey(a);
      const kb = sortKey(b);
      if (ka !== kb) return ka - kb;
      return (Number(a.id) || 0) - (Number(b.id) || 0);
    });
    return { terminalValues, terminalOptions, mapped: sortedCombined, uomLookup };
  }, [parseHeadersForQty, resolveLinkedHeaderQtyFromHeaders, loadUomLookup]);

  const openAddLibelleSelector = async () => {
    if (!previewRow) return;
    setShowAddLibelleModal(true);
    setLoadingAddLibelleOptions(true);
    setSelectedAddLibelleIds([]);
    try {
      const { mapped, uomLookup } = await loadLibellesForPreviewRow(previewRow, {
        preferStoredLayout: false,
        applyCriteriaFilter: true,
      });
      setAvailableAddLibelleOptions(mapped);
      setPreviewUomOptions(uomLookup.values);
      setPreviewUomSymbolByUom(uomLookup.symbolByUom);
      const { data: categoriesData } = await supabase
        .from('categorie_libelle')
        .select('categorie, categorie_eng')
        .order('categorie', { ascending: true });
      const langRaw = String(previewRow.Langue || previewRow.langue || '').trim().toLowerCase();
      const isEnglishCotation = langRaw.includes('english') || langRaw.includes('anglais') || langRaw === 'en';
      const categoryChoices = Array.from(
        new Set(
          (categoriesData || [])
            .map((item: any) => {
              const fr = String(item.categorie || '').trim();
              const en = String(item.categorie_eng || '').trim();
              return isEnglishCotation ? (en || fr) : (fr || en);
            })
            .filter(Boolean)
        )
      );
      setPreviewAllCategoryOptions(categoryChoices);
      const selectedMode = normalizeHeaderKey(String(previewRow['mode de transport'] || ''));
      const { data: headersData } = await supabase
        .from('headers')
        .select('designation_fr, designation_en, "Mode transport"')
        .order('designation_fr', { ascending: true });
      const headerChoices = (headersData || [])
        .filter((item: any) => {
          const headerMode = normalizeHeaderKey(String(item['Mode transport'] || ''));
          return !selectedMode || !headerMode || headerMode === selectedMode;
        })
        .map((item: any) => String(item.designation_fr || item.designation_en || '').trim())
        .filter(Boolean);
      setPreviewHeaderLinkOptions(Array.from(new Set(headerChoices)));
    } finally {
      setLoadingAddLibelleOptions(false);
    }
  };

  const createPreviewLibelle = async (input: CreatePreviewLibelleInput): Promise<QuotationDetailLine | null> => {
    if (!previewRow) return null;
    const terminalIds = input.terminals.filter((id): id is number => Number.isFinite(id));
    const { data: categoriesRef } = await supabase
      .from('categorie_libelle')
      .select('categorie, categorie_eng');
    const rawCategory = String(input.category || '').trim();
    const resolvedCategoryFr =
      (categoriesRef || []).find((item: any) => {
        const fr = String(item.categorie || '').trim().toLowerCase();
        const en = String(item.categorie_eng || '').trim().toLowerCase();
        const target = rawCategory.toLowerCase();
        return target && (target === fr || target === en);
      })?.categorie || rawCategory || 'Sans categorie';

    const payload = {
      charge: input.designation || null,
      charge_eng: input.designation_en || null,
      uom: input.unit || null,
      montant_achat: Number.isFinite(input.upBuy) ? input.upBuy : 0,
      montant_vente: Number.isFinite(input.up) ? input.up : 0,
      mode_transport: input.modeTransport || previewRow['mode de transport'] || null,
      mouvement: input.mouvement || previewRow.mouvement || null,
      Categorie: resolvedCategoryFr,
      tva: Boolean(input.hasVat),
      linkedheader: input.linkedHeader || null,
      terminaux_id_text: JSON.stringify(terminalIds),
      created_by: agent?.email || agent?.Nom || 'SYSTEM',
    };
    let insertResult = await supabase.from('libelle').insert([payload]).select('*').single();
    if (insertResult.error && /terminaux_id_text/i.test(insertResult.error.message || '')) {
      // Compat schémas: certains utilisent terminaux_ids (json/array) au lieu de terminaux_id_text.
      const fallbackPayload: Record<string, unknown> = { ...payload, terminaux_ids: terminalIds };
      delete fallbackPayload.terminaux_id_text;
      insertResult = await supabase.from('libelle').insert([fallbackPayload]).select('*').single();
    }
    if (insertResult.error && /terminaux_ids/i.test(insertResult.error.message || '')) {
      // Dernier fallback legacy: une seule colonne terminaux_id.
      const fallbackPayload: Record<string, unknown> = { ...payload, terminaux_id: terminalIds[0] ?? null };
      delete fallbackPayload.terminaux_id_text;
      insertResult = await supabase.from('libelle').insert([fallbackPayload]).select('*').single();
    }
    const { data, error } = insertResult;
    if (error || !data) {
      Swal.fire('Erreur', error?.message || "Insertion du libellé impossible.", 'error');
      return null;
    }

    const qty = resolveLinkedHeaderQty(input.linkedHeader || String(data.linkedheader || ''));
    const up = Number(data.montant_vente || 0);
    const upBuy = Number(data.montant_achat || 0);
    const totalHt = up * qty;
    const buy = upBuy * qty;
    const hasVat = Boolean(data.tva);
    const vat = hasVat ? totalHt * 0.16 : 0;
    const vatBuy = hasVat ? buy * 0.16 : 0;
    const ttc = totalHt + vat;
    const marge = totalHt - buy;

    return {
      id: typeof data.id === 'number' || typeof data.id === 'string' ? data.id : undefined,
      category: resolvedCategoryFr,
      category_fr: resolvedCategoryFr,
      category_en:
        (categoriesRef || []).find((item: any) => String(item.categorie || '').trim().toLowerCase() === resolvedCategoryFr.toLowerCase())?.categorie_eng ||
        resolvedCategoryFr,
      category_type:
        (categoriesRef || []).find((item: any) => String(item.categorie || '').trim().toLowerCase() === resolvedCategoryFr.toLowerCase())?.type ||
        'Débours',
      designation: String(data.charge || '-'),
      designation_en: String(data.charge_eng || data.charge || '-'),
      unit: String(data.uom || '-'),
      uomSymbol: previewUomSymbolByUom[String(data.uom || '').trim().toLowerCase()] || '',
      hasVat,
      qty,
      up,
      totalHt,
      vat,
      ttc,
      upBuy,
      buy,
      vatBuy,
      marge,
      linkedHeader: String(data.linkedheader || ''),
      terminalIds,
    };
  };

  const loadQuickCategoryRows = useCallback(async () => {
    const { data } = await supabase.from('categorie_libelle').select('id, categorie, categorie_eng, type').order('id', { ascending: true });
    setQuickCategoryRows((data || []).map((item: any) => ({
      id: Number(item.id),
      categorie: String(item.categorie || ''),
      categorie_eng: String(item.categorie_eng || ''),
      type: String(item.type || ''),
    })));
  }, []);

  const loadQuickTerminalDependencies = useCallback(async () => {
    const [{ data: points }, { data: regions }] = await Promise.all([
      supabase.from('points_entree').select('designation').order('designation', { ascending: true }),
      supabase.from('regions').select('designation').order('designation', { ascending: true }),
    ]);
    setQuickPointEntreeOptions((points || []).map((item: any) => String(item.designation || '')).filter(Boolean));
    setQuickRegionOptions((regions || []).map((item: any) => String(item.designation || '')).filter(Boolean));
  }, []);

  const requestAddUomFromPreview = async (): Promise<string | null> => {
    setQuickUomInput('');
    setShowQuickUomModal(true);
    return new Promise((resolve) => {
      quickUomResolverRef.current = resolve;
    });
  };

  const requestAddCategoryFromPreview = async (): Promise<string | null> => {
    setQuickCategorySearch('');
    setQuickCategoryFr('');
    setQuickCategoryEng('');
    setQuickCategoryType('Débours');
    setEditingQuickCategoryId(null);
    await loadQuickCategoryRows();
    setShowQuickCategoryModal(true);
    return new Promise((resolve) => {
      quickCategoryResolverRef.current = resolve;
    });
  };

  const requestAddTerminalFromPreview = async (modeTransport: string): Promise<TerminalOption | null> => {
    await loadQuickTerminalDependencies();
    setQuickTerminalForm({
      designation: '',
      mode_transport: String(modeTransport || '').trim(),
      point_entree: '',
      region: '',
    });
    setShowQuickTerminalModal(true);
    return new Promise((resolve) => {
      quickTerminalResolverRef.current = resolve;
    });
  };

  const closeQuickUomModal = (result: string | null) => {
    setShowQuickUomModal(false);
    quickUomResolverRef.current?.(result);
    quickUomResolverRef.current = null;
  };

  const closeQuickCategoryModal = (result: string | null) => {
    setShowQuickCategoryModal(false);
    quickCategoryResolverRef.current?.(result);
    quickCategoryResolverRef.current = null;
  };

  const closeQuickTerminalModal = (result: TerminalOption | null) => {
    setShowQuickTerminalModal(false);
    quickTerminalResolverRef.current?.(result);
    quickTerminalResolverRef.current = null;
  };

  const saveQuickUomFromModal = async () => {
    const next = String(quickUomInput || '').trim();
    if (!next) return;
    const { error } = await supabase
      .from('uom')
      .insert([{ uom: next, symbole: next, created_by: agent?.email || agent?.Nom || 'SYSTEM' }]);
    if (error) return Swal.fire('Erreur', error.message, 'error');
    setPreviewUomOptions((prev) => (prev.includes(next) ? prev : [...prev, next]));
    closeQuickUomModal(next);
  };

  const saveQuickCategoryFromModal = async () => {
    const fr = String(quickCategoryFr || '').trim();
    const en = String(quickCategoryEng || '').trim();
    if (!fr) return;
    const response = editingQuickCategoryId
      ? await supabase
          .from('categorie_libelle')
          .update({ categorie: fr, categorie_eng: en || null, type: quickCategoryType })
          .eq('id', editingQuickCategoryId)
      : await supabase
          .from('categorie_libelle')
          .insert([{ categorie: fr, categorie_eng: en || null, type: quickCategoryType }]);
    if (response.error) return Swal.fire('Erreur', response.error.message, 'error');
    await loadQuickCategoryRows();
    closeQuickCategoryModal(fr);
  };

  const deleteQuickCategoryFromModal = async (rowId: number) => {
    const response = await supabase.from('categorie_libelle').delete().eq('id', rowId);
    if (response.error) return Swal.fire('Erreur', response.error.message, 'error');
    await loadQuickCategoryRows();
  };

  const saveQuickTerminalFromModal = async () => {
    const designation = String(quickTerminalForm.designation || '').trim();
    if (!designation) return;
    const payload: Record<string, unknown> = {
      designation,
      mode_transport: quickTerminalForm.mode_transport || null,
      point_entree: quickTerminalForm.point_entree || null,
      region: quickTerminalForm.region || null,
      created_by: agent?.email || agent?.Nom || 'SYSTEM',
    };
    const { data, error } = await supabase
      .from('terminaux')
      .insert([payload])
      .select('id, designation, mode_transport')
      .single();
    if (error) return Swal.fire('Erreur', error.message, 'error');
    const next: TerminalOption = {
      id: Number(data?.id),
      designation: String(data?.designation || designation),
      mode_transport: String(data?.mode_transport || quickTerminalForm.mode_transport || ''),
    };
    setPreviewTerminalOptions((prev) => (prev.some((item) => item.id === next.id) ? prev : [...prev, next]));
    setPreviewTerminalValues((prev) => (prev.includes(next.designation) ? prev : [...prev, next.designation]));
    closeQuickTerminalModal(next);
  };

  const confirmAddSelectedLibelles = (optionsSource?: QuotationDetailLine[]) => {
    if (selectedAddLibelleIds.length === 0) return;
    const selectedSet = new Set(selectedAddLibelleIds.map((id) => String(id)));
    const source = optionsSource || availableAddLibelleOptions;
    setPreviewQuotationDetails((prev) => {
      const existingIds = new Set(prev.map((row) => String(row.id ?? '')));
      const additions = source
        .filter((row) => row.id != null && selectedSet.has(String(row.id)) && !existingIds.has(String(row.id)))
        .map((row) =>
          recomputeQuotationRow({
            ...row,
            // Keep TVA from selected libelle; only force false in exoneration regime.
            hasVat: previewIsExonerationRegime ? false : Boolean(row.hasVat),
          })
        );
      return [...prev, ...additions];
    });
    setShowAddLibelleModal(false);
    setSelectedAddLibelleIds([]);
  };

  const openCbmModal = async () => {
    const isMaritimeMode = normalizeHeaderKey(String(previewRow?.['mode de transport'] || '')).includes('maritime');
    const raw = previewRow?.calculcbm;
    if (raw) {
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        const parsedRows = Array.isArray((parsed as { rows?: unknown[] })?.rows) ? (parsed as { rows: unknown[] }).rows : [];
        const nextRows =
          parsedRows.length > 0
            ? parsedRows.map((row) => {
                const data = row as {
                  length?: number | string;
                  width?: number | string;
                  height?: number | string;
                  colis?: number | string;
                  poidsBrut?: number | string;
                  containerSize?: '20' | '40' | '';
                  containerType?: 'Dry' | 'Reefer' | 'FlatRack' | 'HighCube' | '';
                };
                return {
                  length: String(data.length ?? ''),
                  width: String(data.width ?? ''),
                  height: String(data.height ?? ''),
                  colis: String(data.colis ?? '1'),
                  poidsBrut: String(data.poidsBrut ?? ''),
                  containerSize: isMaritimeMode ? (data.containerSize === '20' || data.containerSize === '40' ? data.containerSize : '') : '',
                  containerType: isMaritimeMode
                    ? (data.containerType === 'Dry' || data.containerType === 'Reefer' || data.containerType === 'FlatRack' || data.containerType === 'HighCube'
                      ? data.containerType
                      : '')
                    : '',
                };
              })
            : [{ length: '', width: '', height: '', colis: '1', poidsBrut: '', containerSize: '', containerType: '' }];
        setCbmRows(nextRows);
        const nextUom = String((parsed as { uom?: string })?.uom || '');
        if (nextUom) {
          setCbmForm({ uom: nextUom });
        }
      } catch {
        // ignore invalid persisted JSON and keep current form values
      }
    }
    setShowCbmModal(true);
    const shouldLoadUom = cbmUomOptions.length === 0;
    const shouldLoadContainerTypes = isMaritimeMode && cbmContainerTypeOptions.length === 0;
    if (!shouldLoadUom && !shouldLoadContainerTypes) return;

    setLoadingUomOptions(true);
    try {
      const [uomResponse, containerTypeResponse] = await Promise.all([
        shouldLoadUom
          ? supabase.from('uom').select('id, uom, symbole').order('uom', { ascending: true })
          : Promise.resolve({ data: null as any }),
        shouldLoadContainerTypes
          ? supabase.from('type de conteneur').select('designation').order('designation', { ascending: true })
          : Promise.resolve({ data: null as any }),
      ]);

      if (shouldLoadUom) {
        const options = (uomResponse.data || []).map((row: any) => ({
          id: Number(row.id),
          uom: String(row.uom || ''),
          symbole: row.symbole ? String(row.symbole) : '',
        }));
        setCbmUomOptions(options);
        if (!cbmForm.uom && options.length > 0) {
          setCbmForm((prev) => ({ ...prev, uom: options[0].uom }));
        }
      }

      if (shouldLoadContainerTypes) {
        const options = Array.from(
          new Set(
            (containerTypeResponse.data || [])
              .map((row: any) => String(row.designation || '').trim())
              .filter(Boolean)
          )
        );
        setCbmContainerTypeOptions(options);
      }
    } finally {
      setLoadingUomOptions(false);
    }
  };

  const applyCbmToHeaders = async () => {
    const isMaritimeMode = normalizeHeaderKey(String(previewRow?.['mode de transport'] || '')).includes('maritime');
    if (!cbmForm.uom) {
      Swal.fire('Champ requis', 'Renseignez UOM.', 'warning');
      return;
    }
    const parsedRows = cbmRows.map((row) => ({
      l: Number(String(row.length || '').replace(',', '.')),
      w: Number(String(row.width || '').replace(',', '.')),
      h: Number(String(row.height || '').replace(',', '.')),
      colis: Number(String(row.colis || '').replace(',', '.')),
      poidsBrut: Number(String(row.poidsBrut || '').replace(',', '.')),
      containerSize: row.containerSize === '20' || row.containerSize === '40' ? row.containerSize : '',
      containerType:
        row.containerType === 'Dry' || row.containerType === 'Reefer' || row.containerType === 'FlatRack' || row.containerType === 'HighCube'
          ? row.containerType
          : '',
    }));
    const validRows = parsedRows.filter(
      (row) => Number.isFinite(row.l) && Number.isFinite(row.w) && Number.isFinite(row.h) && Number.isFinite(row.colis) && row.colis > 0
    );
    if (validRows.length === 0) {
      Swal.fire('Champ requis', 'Ajoutez au moins une ligne valide (L, l, H, colis).', 'warning');
      return;
    }
    const totalVolume = validRows.reduce(
      (acc, row) => acc + (toMeters(row.l, cbmForm.uom) * toMeters(row.w, cbmForm.uom) * toMeters(row.h, cbmForm.uom) * row.colis),
      0
    );
    const totalPoidsBrut = validRows.reduce((acc, row) => acc + (Number.isFinite(row.poidsBrut) ? row.poidsBrut : 0), 0);
    const totalPoidsNet = totalVolume * 167;
    const conteneur20 = isMaritimeMode
      ? validRows.reduce((acc, row) => acc + (row.containerSize === '20' ? row.colis : 0), 0)
      : 0;
    const conteneur40 = isMaritimeMode
      ? validRows.reduce((acc, row) => acc + (row.containerSize === '40' ? row.colis : 0), 0)
      : 0;
    const totalConteneurs = conteneur20 + conteneur40;
    const nextComputation: CbmComputation = {
      uom: cbmForm.uom,
      rows: validRows.map((row) => ({
        length: row.l,
        width: row.w,
        height: row.h,
        colis: row.colis,
        poidsBrut: Number.isFinite(row.poidsBrut) ? row.poidsBrut : 0,
        containerSize: row.containerSize,
        containerType: row.containerType,
      })),
      totals: {
        volume: Number(totalVolume.toFixed(4)),
        poidsBrut: Number(totalPoidsBrut.toFixed(4)),
        poidsNet: Number(totalPoidsNet.toFixed(4)),
        conteneur20: Number(conteneur20.toFixed(2)),
        conteneur40: Number(conteneur40.toFixed(2)),
        totalConteneurs: Number(totalConteneurs.toFixed(2)),
      },
    };
    setPreviewCbmComputation(nextComputation);
    const cbmTotals = {
      volume: Number(totalVolume.toFixed(4)),
      poidsBrut: Number(totalPoidsBrut.toFixed(4)),
      poidsNet: Number(totalPoidsNet.toFixed(4)),
      conteneur20: Number(conteneur20.toFixed(2)),
      conteneur40: Number(conteneur40.toFixed(2)),
      totalConteneurs: Number(totalConteneurs.toFixed(2)),
    };
    const nextHeaders = applyCifCalculation(applyCbmCalculation(previewCargoHeaders, cbmTotals));
    setPreviewCargoHeaders(nextHeaders);
    if (previewRow?.id) {
      const { error } = await supabase
        .from('cotation')
        .update({
          calculcbm: JSON.stringify(nextComputation),
          headers: JSON.stringify(
            nextHeaders.map((item) => ({
              id: item.id ?? null,
              designation_fr: item.designation_fr || null,
              designation_en: item.designation_en || null,
              type_du_champs: item.type_du_champs || null,
              option: item.option || null,
              value: item.value || null,
            }))
          ),
          updated_at: new Date().toISOString(),
        })
        .eq('id', previewRow.id);
      if (error) {
        Swal.fire('Erreur', error.message || 'Enregistrement CBM impossible.', 'error');
        return;
      }
      setPreviewRow((prev) =>
        prev
          ? {
              ...prev,
              calculcbm: JSON.stringify(nextComputation),
              headers: JSON.stringify(
                nextHeaders.map((item) => ({
                  id: item.id ?? null,
                  designation_fr: item.designation_fr || null,
                  designation_en: item.designation_en || null,
                  type_du_champs: item.type_du_champs || null,
                  option: item.option || null,
                  value: item.value || null,
                }))
              ),
            }
          : prev
      );
    }
    setShowCbmModal(false);
  };

  const parseStoredHeaders = (rawHeaders: unknown): CargoHeaderEntry[] => {
    if (!rawHeaders) return [];
    try {
      const parsed = typeof rawHeaders === 'string' ? JSON.parse(rawHeaders) : rawHeaders;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((item) => ({
          id: item?.id,
          designation_fr: String(item?.designation_fr || item?.designation_en || '').trim(),
          designation_en: item?.designation_en ? String(item.designation_en).trim() : '',
          type_du_champs: item?.type_du_champs ? String(item.type_du_champs).trim() : '',
          option: item?.option ? String(item.option).trim() : '',
          value: item?.value ? String(item.value) : '',
        }))
        .filter((item) => item.designation_fr);
    } catch {
      return [];
    }
  };

  const addDocumentsToPreview = async (incomingFiles: File[]) => {
    if (!previewRow?.id || incomingFiles.length === 0) return;
    setAddingPreviewDocuments(true);
    try {
      const existingFilePaths = parseStoredFiles(previewRow.hasfile);
      const uploadedPaths: string[] = [];
      for (const file of incomingFiles) {
        const safeName = sanitizeFileName(file.name);
        const codeFolder = String(previewRow.code || 'cotation');
        const filePath = `${codeFolder}/${Date.now()}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from('cotation_docs_filles')
          .upload(filePath, file, { upsert: false });
        if (!uploadError) uploadedPaths.push(filePath);
      }
      if (uploadedPaths.length === 0) {
        Swal.fire('Info', "Aucun document n'a été ajouté.", 'info');
        return;
      }
      const mergedPaths = [...existingFilePaths, ...uploadedPaths];
      const { error } = await supabase
        .from('cotation')
        .update({ hasfile: JSON.stringify(mergedPaths), updated_at: new Date().toISOString() })
        .eq('id', previewRow.id);
      if (error) throw error;
      setPreviewRow((prev) => (prev ? { ...prev, hasfile: JSON.stringify(mergedPaths) } : prev));
      await fetchRows();
      Swal.fire('Succès', 'Documents ajoutés au dossier.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || "Impossible d'ajouter les documents.", 'error');
    } finally {
      setAddingPreviewDocuments(false);
    }
  };

  useEffect(() => {
    if (!previewRow?.id) return;
    let cancelled = false;
    const loadPreviewQuotationDetails = async () => {
      setLoadingPreviewQuotationDetails(true);
      const result = await loadLibellesForPreviewRow(previewRow);
      if (cancelled) {
        return;
      }
      setPreviewTerminalValues(result.terminalValues);
      setPreviewTerminalOptions(result.terminalOptions);
      setPreviewUomOptions(result.uomLookup.values);
      setPreviewUomSymbolByUom(result.uomLookup.symbolByUom);
      setPreviewQuotationDetails(result.mapped);
      if (!cancelled) setLoadingPreviewQuotationDetails(false);
    };
    void loadPreviewQuotationDetails();
    return () => {
      cancelled = true;
      setLoadingPreviewQuotationDetails(false);
    };
  }, [
    previewRow?.id,
    previewRow?.['mode de transport'],
    previewRow?.mouvement,
    previewRow?.terminale,
    loadLibellesForPreviewRow,
  ]);

  const openSubmitValidationPanel = async () => {
    if (!previewRow?.id) return;
    if (!canMutateCotation(previewRow)) {
      Swal.fire('Info', "Cette cotation est déjà en attente de validation et ne peut pas être resoumise.", 'info');
      return;
    }
    if (!canSubmitCotationAction) {
      Swal.fire('Info', "Vous n'avez pas la permission de soumettre pour validation niveau 1.", 'info');
      return;
    }
    setClosingSubmitValidationPanel(false);
    setLoadingValidationAgents(true);
    setShowSubmitValidationPanel(true);
    setSelectedCommercialValidatorId(null);
    setSelectedDgValidatorId(null);
    try {
      const { data, error } = await supabase
        .from('AGENTS')
        .select('ID, Nom, email, Role, REGION, statut, permission, permission_cotation')
        .eq('statut', 'Actif')
        .order('Nom', { ascending: true });
      if (error) throw error;
      const all = (data || []).map((item: any) => ({
        id: Number(item.ID),
        name: String(item.Nom || '').trim(),
        email: String(item.email || '').trim(),
        role: String(item.Role || '').trim(),
        region: String(item.REGION || '').trim(),
        permission: item.permission_cotation || item.permission,
      }));
      const cotationRegionKey = normalizeHeaderKey(String(previewRow.Region || previewRow.region || ''));
      const isRegionEligible = (agentRegionRaw: string) => {
        const agentRegionKey = normalizeHeaderKey(agentRegionRaw);
        if (!agentRegionKey || agentRegionKey === 'tout' || agentRegionKey === 'all') return true;
        if (!cotationRegionKey) return true;
        return agentRegionKey === cotationRegionKey;
      };
      const lvl1 = all
        .filter((agentRow) =>
          agentRow.id > 0 &&
          agentRow.email &&
          isCommercialValidator(agentRow.permission) &&
          isRegionEligible(agentRow.region)
        )
        .map(({ id, name, email, role, region }) => ({ id, name: name || email, email, role, region }));
      const lvl2 = all
        .filter((agentRow) =>
          agentRow.id > 0 &&
          agentRow.email &&
          isDgValidator(agentRow.permission) &&
          isRegionEligible(agentRow.region)
        )
        .map(({ id, name, email, role, region }) => ({ id, name: name || email, email, role, region }));
      setCommercialValidators(lvl1);
      setDgValidators(lvl2);
      setSelectedCommercialValidatorId((prev) => prev ?? lvl1[0]?.id ?? null);
      setSelectedDgValidatorId((prev) => prev ?? lvl2[0]?.id ?? null);
    } catch (error: any) {
      setShowSubmitValidationPanel(false);
      Swal.fire('Erreur', error?.message || 'Chargement validateurs impossible.', 'error');
    } finally {
      setLoadingValidationAgents(false);
    }
  };

  const submitPreviewWithValidation = async () => {
    if (!previewRow?.id) return;
    if (!selectedCommercialValidatorId || !selectedDgValidatorId) {
      Swal.fire('Info', 'Sélectionnez un validateur pour chaque niveau.', 'info');
      return;
    }
    const level1 = commercialValidators.find((item) => item.id === selectedCommercialValidatorId);
    const level2 = dgValidators.find((item) => item.id === selectedDgValidatorId);
    if (!level1 || !level2) {
      Swal.fire('Info', 'Validateurs sélectionnés introuvables.', 'info');
      return;
    }
    setSubmittingWithValidation(true);
    try {
      const selectedPoc = previewPocOptions.find((poc) => poc.id === previewSelectedPocId);
      const parsedClient = parseClientField(previewRow.client);
      const nextClient = buildClientField(parsedClient.client_name || '', selectedPoc || null);
      const effectiveNoteSections = mergePreviewSectionsWithSelection(previewNoteSections, selectedPreviewNoteKeys);
      const nextNote = stringifyCotationNoteSections(effectiveNoteSections);
      const { error } = await supabase
        .from('cotation')
        .update({
          statut: 'En attente validation niveau 1',
          validation_commercial: buildValidatorSignature(level1.email),
          validation_dg: buildValidatorSignature(level2.email),
          client: nextClient,
          note: nextNote,
          updated_at: new Date().toISOString(),
        })
        .eq('id', previewRow.id);
      if (error) throw error;
      setPreviewNoteSections(effectiveNoteSections);
      setPreviewRow((prev) =>
        prev
          ? {
              ...prev,
              statut: 'En attente validation niveau 1',
              validation_commercial: buildValidatorSignature(level1.email),
              validation_dg: buildValidatorSignature(level2.email),
              client: nextClient,
              note: nextNote || undefined,
            }
          : prev
      );
      const notificationRow: Cotation = {
        ...previewRow,
        statut: 'En attente validation niveau 1',
        validation_commercial: buildValidatorSignature(level1.email),
        validation_dg: buildValidatorSignature(level2.email),
      };
      void notifyByEmail('soumission', notificationRow, {
        recipients: [level1.email, level2.email],
      });
      setPreviewEditMode(false);
      setShowSubmitValidationPanel(false);
      await fetchRows();
      Swal.fire('Succès', 'Cotation soumise en attente de validation niveau 1.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Soumission impossible.', 'error');
    } finally {
      setSubmittingWithValidation(false);
    }
  };

  const validatePreviewRow = async () => {
    if (!previewRow?.id) return;
    const statusKey = normalizeHeaderKey(String(previewRow.statut || ''));
    const isLevel1 = statusKey.includes(normalizeHeaderKey('en attente validation niveau 1'));
    const isLevel2 = statusKey.includes(normalizeHeaderKey('en attente validation niveau 2'));
    if (!isLevel1 && !isLevel2) {
      Swal.fire('Info', 'Cette cotation ne nécessite pas de validation manuelle.', 'info');
      return;
    }
    if (!canCurrentUserActAsSelectedValidator(previewRow)) {
      Swal.fire('Info', "Vous n'êtes pas le validateur sélectionné pour cette étape.", 'info');
      return;
    }
    const canLevel2OverrideAtLevel1 = isLevel1 && canValidateLevel2Action;
    if (isLevel1 && !canValidateLevel1Action && !canLevel2OverrideAtLevel1) {
      Swal.fire('Info', "Vous n'avez pas la permission de valider cette étape.", 'info');
      return;
    }
    if (isLevel2 && !canValidateLevel2Action) {
      Swal.fire('Info', "Vous n'avez pas la permission de valider le niveau 2.", 'info');
      return;
    }
    const nextStatus = isLevel2 || canLevel2OverrideAtLevel1
      ? 'Validée'
      : 'En attente validation niveau 2';
    const validationPatch: Partial<Cotation> = (isLevel2 || canLevel2OverrideAtLevel1)
      ? { validation_dg: withValidationDateTime(previewRow.validation_dg) }
      : { validation_commercial: withValidationDateTime(previewRow.validation_commercial) };
    const { error } = await supabase
      .from('cotation')
      .update({ statut: nextStatus, ...validationPatch, updated_at: new Date().toISOString() })
      .eq('id', previewRow.id);
    if (error) {
      Swal.fire('Erreur', error.message || 'Validation impossible.', 'error');
      return;
    }
    setPreviewRow((prev) => (prev ? { ...prev, ...validationPatch, statut: nextStatus } : prev));
    void notifyByEmail('validation', { ...previewRow, ...validationPatch, statut: nextStatus });
    await fetchRows();
    Swal.fire('Succès', `Cotation passée en ${nextStatus}.`, 'success');
  };

  const submitPreviewRejection = async () => {
    if (!previewRow?.id) return;
    const nextReason = String(rejectReason || '').trim();
    if (!nextReason) {
      Swal.fire('Info', 'Veuillez renseigner la raison du rejet.', 'info');
      return;
    }
    setSubmittingReject(true);
    try {
      const existingHistory = parseRejectionHistory(previewRow.rejet);
      const nextEntry: RejectionHistoryEntry = {
        rejected_at: new Date().toISOString(),
        validator_email: String(agent?.email || ''),
        validator_name: String(agent?.Nom || agent?.email || ''),
        reason: nextReason,
      };
      const nextHistory = [...existingHistory, nextEntry];
      const nextRejet = JSON.stringify(nextHistory);
      const { error } = await supabase
        .from('cotation')
        .update({
          statut: 'Rejetée',
          rejet: nextRejet,
          updated_at: new Date().toISOString(),
        })
        .eq('id', previewRow.id);
      if (error) throw error;
      setPreviewRow((prev) => (prev ? { ...prev, statut: 'Rejetée', rejet: nextRejet } : prev));
      void notifyByEmail('rejet', { ...previewRow, statut: 'Rejetée', rejet: nextRejet }, { rejectReason: nextReason });
      setShowRejectValidationPanel(false);
      setRejectReason('');
      setRejectSidebarMode('new');
      await fetchRows();
      Swal.fire('Succès', 'Cotation rejetée.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Rejet impossible.', 'error');
    } finally {
      setSubmittingReject(false);
    }
  };

  const previewIsExonerationRegime = useMemo(() => {
    const rowRegimeRaw = String(
      (previewRow as Record<string, unknown> | null)?.Regime ||
      (previewRow as Record<string, unknown> | null)?.regime ||
      ''
    ).trim();
    const regimeFromHeadersRaw = String(
      (previewCargoHeaders || []).find((header) => {
        const key = normalizeHeaderKey(String(header.designation_fr || header.designation_en || ''));
        return key.includes('regime');
      })?.value || ''
    ).trim();
    const regimeKey = normalizeHeaderKey(rowRegimeRaw || regimeFromHeadersRaw);
    return regimeKey.includes('exoneration');
  }, [previewRow, previewCargoHeaders]);

  const savePreviewRow = async () => {
    if (!previewRow?.id) return;
    if (!canMutateCotation(previewRow)) {
      Swal.fire('Info', "Cette cotation est en attente de validation et ne peut pas être modifiée.", 'info');
      return;
    }
    setSavingPreviewCotation(true);
    Swal.fire({
      title: 'Mise à jour en cours...',
      html: LOGISTICS_SWAL_LOADER_HTML,
      allowOutsideClick: false,
      allowEscapeKey: false,
      showConfirmButton: false,
    });
    try {
      const libelleRowsToPersist = previewQuotationDetails.filter((row) => {
        const numericId = Number(row.id);
        return Number.isFinite(numericId) && numericId > 0;
      });
      const { data: categoriesRef } = await supabase
        .from('categorie_libelle')
        .select('categorie, categorie_eng, type');
      const resolveCategoryFr = (value?: string) => {
        const raw = String(value || '').trim();
        if (!raw) return null;
        const target = raw.toLowerCase();
        const match = (categoriesRef || []).find((item: any) => {
          const fr = String(item.categorie || '').trim().toLowerCase();
          const en = String(item.categorie_eng || '').trim().toLowerCase();
          return target === fr || target === en;
        });
        return match?.categorie || raw;
      };
      for (const row of libelleRowsToPersist) {
        const numericId = Number(row.id);
        const payload = {
          charge: row.designation || null,
          charge_eng: row.designation_en || null,
          uom: row.unit || null,
          montant_vente: Number.isFinite(row.up) ? row.up : 0,
          montant_achat: Number.isFinite(row.upBuy) ? row.upBuy : 0,
          tva: previewIsExonerationRegime ? false : Boolean(row.hasVat),
          Categorie: resolveCategoryFr(row.category) || null,
          linkedheader: row.linkedHeader || null,
          updated_at: new Date().toISOString(),
        };
        const { error: libelleError } = await supabase
          .from('libelle')
          .update(payload)
          .eq('id', numericId);
        if (libelleError) throw libelleError;
      }

      const selectedPoc = previewPocOptions.find((poc) => poc.id === previewSelectedPocId);
      const parsedClient = parseClientField(previewRow.client);
      const nextClient = buildClientField(parsedClient.client_name || '', selectedPoc || null);
      const effectiveNoteSections = mergePreviewSectionsWithSelection(previewNoteSections, selectedPreviewNoteKeys);
      const nextNote = stringifyCotationNoteSections(effectiveNoteSections);
      const byCategoryType = (line: QuotationDetailLine) => {
        const raw = String(line.category || '').trim().toLowerCase();
        const match = (categoriesRef || []).find((item: any) => {
          const fr = String(item.categorie || '').trim().toLowerCase();
          const en = String(item.categorie_eng || '').trim().toLowerCase();
          return raw === fr || raw === en;
        });
        return normalizeHeaderKey(String(match?.type || 'Débours'));
      };
      const previewLineOrder = new Map(previewQuotationDetails.map((line, index) => [line, index]));
      const buildJsonForType = (targetType: 'debours' | 'prestation') =>
        JSON.stringify(
          Object.entries(
            previewQuotationDetails
              .filter((line) => {
                const lineType = byCategoryType(line);
                return targetType === 'debours'
                  ? lineType.includes(normalizeHeaderKey('debours'))
                  : lineType.includes(normalizeHeaderKey('prestation'));
              })
              .reduce<Record<string, ReturnType<typeof serializeQuotationLineForStorage>[]>>((acc, line) => {
                const key = line.category || 'Sans categorie';
                if (!acc[key]) acc[key] = [];
                const lineForStorage = previewIsExonerationRegime ? { ...line, hasVat: false } : line;
                acc[key].push(serializeQuotationLineForStorage(lineForStorage, previewLineOrder.get(line) ?? 0));
                return acc;
              }, {})
          ).map(([category, items]) => ({ category, items }))
        );
      const { error } = await supabase
        .from('cotation')
        .update({
          statut: 'Draft',
          client: nextClient,
          note: nextNote,
          calculcbm: previewCbmComputation ? JSON.stringify(previewCbmComputation) : null,
          debours: buildJsonForType('debours'),
          prestations: buildJsonForType('prestation'),
          headers: JSON.stringify(
            previewCargoHeaders.map((item) => ({
              id: item.id ?? null,
              designation_fr: item.designation_fr || null,
              designation_en: item.designation_en || null,
              type_du_champs: item.type_du_champs || null,
              option: item.option || null,
              value: item.value || null,
            }))
          ),
          updated_at: new Date().toISOString(),
        })
        .eq('id', previewRow.id);
      if (error) throw error;
      setPreviewNoteSections(effectiveNoteSections);
      setPreviewRow((prev) =>
        prev
          ? {
              ...prev,
              statut: 'Draft',
              client: nextClient,
              note: nextNote || undefined,
              calculcbm: previewCbmComputation ? JSON.stringify(previewCbmComputation) : null,
              debours: buildJsonForType('debours'),
              prestations: buildJsonForType('prestation'),
              headers: JSON.stringify(
                previewCargoHeaders.map((item) => ({
                  id: item.id ?? null,
                  designation_fr: item.designation_fr || null,
                  designation_en: item.designation_en || null,
                  type_du_champs: item.type_du_champs || null,
                  option: item.option || null,
                  value: item.value || null,
                }))
              ),
            }
          : prev
      );
      setPreviewEditMode(false);
      await fetchRows();
      Swal.close();
      Swal.fire('Succès', 'Cotation sauvegardée.', 'success');
      onNavigateMenu?.('ao-cotations-demande');
    } catch (error: any) {
      Swal.close();
      Swal.fire('Erreur', error?.message || 'Sauvegarde impossible.', 'error');
    } finally {
      setSavingPreviewCotation(false);
    }
  };

  const refreshPreviewCargoHeaders = useCallback(async () => {
    if (!previewRow?.id) return;
    setRefreshingPreviewHeaders(true);
    try {
      const serviceName = String(previewRow.service_vendu || '').trim();
      const modeTransport = normalizeHeaderKey(String(previewRow['mode de transport'] || ''));
      const savedHeaders = parseStoredHeaders(previewRow.headers);
      if (!serviceName) {
        if (!modeTransport) {
          setPreviewCargoHeaders(savedHeaders);
          return;
        }
      }
      const { data, error } = await supabase
        .from('headers')
        .select('id, designation_fr, designation_en, service, "Type du champs", option, "Mode transport"')
        .order('id', { ascending: true });
      if (error) {
        setPreviewCargoHeaders(savedHeaders);
        return;
      }
      const matchingHeaders = (data || []).filter((header: any) => {
        const headerMode = normalizeHeaderKey(String(header['Mode transport'] || ''));
        const headerService = String(header.service || '').trim().toLowerCase();
        const serviceMatch = !serviceName || !headerService || headerService === serviceName.toLowerCase();
        const modeMatch =
          !modeTransport ||
          !headerMode ||
          headerMode === modeTransport ||
          headerMode.includes(modeTransport) ||
          modeTransport.includes(headerMode);
        return modeMatch || serviceMatch;
      });
      const savedByKey = new Map(
        savedHeaders.map((item) => [
          `${String(item.id ?? '')}::${String(item.designation_fr || '').toLowerCase()}`,
          item.value || '',
        ])
      );
      const merged = matchingHeaders.map((header) => {
        const fr = String(header.designation_fr || header.designation_en || '').trim();
        const keyWithId = `${String(header.id ?? '')}::${fr.toLowerCase()}`;
        const keyWithoutId = `::${fr.toLowerCase()}`;
        return {
          id: header.id,
          designation_fr: fr,
          designation_en: String(header.designation_en || '').trim(),
          type_du_champs: String(header['Type du champs'] || 'Zone de saisie').trim(),
          option: String(header.option || '').trim(),
          value: savedByKey.get(keyWithId) ?? savedByKey.get(keyWithoutId) ?? '',
        };
      });
      const extras = savedHeaders.filter(
        (saved) =>
          !merged.some(
            (item) =>
              String(item.id ?? '') === String(saved.id ?? '') &&
              String(item.designation_fr || '').toLowerCase() === String(saved.designation_fr || '').toLowerCase()
          )
      );
      setPreviewCargoHeaders(applyCifCalculation([...merged, ...extras]));
    } finally {
      setRefreshingPreviewHeaders(false);
    }
  }, [previewRow?.id, previewRow?.service_vendu, previewRow?.headers, previewRow?.['mode de transport']]);

  const refreshPreviewAllData = useCallback(async () => {
    if (!previewRow?.id) return;
    const { data, error } = await supabase
      .from('cotation')
      .select('*')
      .eq('id', previewRow.id)
      .single();
    if (error) {
      Swal.fire('Erreur', error.message || 'Actualisation impossible.', 'error');
      return;
    }
    if (data) {
      setPreviewRow(data as Cotation);
    }
    await fetchRows();
  }, [previewRow?.id]);

  useEffect(() => {
    if (!previewRow?.id) return;
    void refreshPreviewCargoHeaders();
  }, [previewRow?.id, previewRow?.service_vendu, previewRow?.headers, refreshPreviewCargoHeaders]);

  // Donnees client / POC pour le modal de visualisation (adresse, liste POC).
  useEffect(() => {
    if (!previewRow) return;
    let cancelled = false;
    const load = async () => {
      const clientParsed = parseClientField(previewRow.client);
      const clientName = String(clientParsed.client_name || '').trim();
      const rowPoc = parsePocFromClient(previewRow.client);
      setPreviewNoteSections(parseCotationNoteSections(previewRow.note));
      if (!clientName) {
        if (!cancelled) {
          setPreviewClientAddress('');
          if (rowPoc?.poc_name) {
            setPreviewPocOptions([
              {
                id: -1,
                nom_complet: rowPoc.poc_name,
                email: rowPoc.poc_email,
                contact: rowPoc.poc_phone,
              },
            ]);
            setPreviewSelectedPocId(-1);
          } else {
            setPreviewPocOptions([]);
            setPreviewSelectedPocId(null);
          }
        }
        return;
      }
      const { data: clientRows } = await supabase
        .from('clients')
        .select('id, nom, adresse_facturation')
        .ilike('nom', clientName)
        .limit(1);
      if (cancelled) return;
      const addr = String(clientRows?.[0]?.adresse_facturation || '').trim();
      setPreviewClientAddress(addr);
      const clientId = Number(clientRows?.[0]?.id || 0);
      if (!clientId) {
        if (rowPoc?.poc_name) {
          setPreviewPocOptions([
            {
              id: -1,
              nom_complet: rowPoc.poc_name,
              email: rowPoc.poc_email,
              contact: rowPoc.poc_phone,
            },
          ]);
          setPreviewSelectedPocId(-1);
        } else {
          setPreviewPocOptions([]);
          setPreviewSelectedPocId(null);
        }
        return;
      }
      const { data: pocs } = await supabase
        .from('client_poc')
        .select('id, nom_complet, email, contact')
        .eq('id_client', clientId)
        .order('nom_complet', { ascending: true });
      if (cancelled) return;
      let options = (pocs || []).map((r: any) => ({
        id: Number(r.id),
        nom_complet: String(r.nom_complet || ''),
        email: r.email ? String(r.email) : '',
        contact: r.contact ? String(r.contact) : '',
      }));
      const noteName = String(rowPoc?.poc_name || '').trim();
      if (noteName && !options.some((o) => o.nom_complet.trim() === noteName)) {
        options = [
          {
            id: -1,
            nom_complet: rowPoc!.poc_name!,
            email: rowPoc?.poc_email ? String(rowPoc.poc_email) : '',
            contact: rowPoc?.poc_phone ? String(rowPoc.poc_phone) : '',
          },
          ...options,
        ];
      }
      setPreviewPocOptions(options);
      const match = noteName
        ? options.find((o) => o.nom_complet.trim() === noteName)
        : undefined;
      setPreviewSelectedPocId(match?.id ?? options[0]?.id ?? null);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [previewRow]);

  const loadPreviewNoteOptions = useCallback(async () => {
      if (!previewRow) return;
      const [{ data: typeRows }, { data: noteRows }, { data: sglAccounts }, { data: allLibelles }] = await Promise.all([
        supabase.from('note_type').select('Type_fr, Type_eng').order('Type_fr', { ascending: true }),
        supabase.from('notes').select('Type, Note_fr, Note_eng, "Mode transport", "Id"').order('Type', { ascending: true }).order('Id', { ascending: true }),
        supabase.from('COMPTES').select('Fournisseur, Banque, Compte, devise, SGL').eq('SGL', true).order('id', { ascending: true }),
        supabase.from('libelle').select('charge, charge_eng, mode_transport, Categorie').order('charge', { ascending: true }),
      ]);
      const grouped: Record<string, string[]> = {};
      const canonicalNoteType = (value?: string) => {
        const raw = String(value || '').trim();
        const key = normalizeHeaderKey(raw);
        if (key.includes('exclusion')) return 'Exclusions';
        if (key.includes('compte') && key.includes('banc')) return 'Comptes bancaires';
        if (key === 'note' || key.includes('note')) return 'Note';
        if ((key.includes('document') && key.includes('requis')) || key.includes('document requis')) return 'Documents requis';
        return raw;
      };
      const langRaw = String(previewRow.Langue || previewRow.langue || '').trim().toLowerCase();
      const isEnglishCotation = langRaw.includes('english') || langRaw.includes('anglais') || langRaw === 'en';
      const existingQuotationLabels = new Set(
        previewQuotationDetails
          .flatMap((line) =>
            isEnglishCotation
              ? [String(line.designation_en || '').trim(), String(line.designation || '').trim()]
              : [String(line.designation || '').trim(), String(line.designation_en || '').trim()]
          )
          .map((value) => normalizeHeaderKey(value))
          .filter(Boolean)
      );
      (typeRows || []).forEach((row: any) => {
        const typeName = canonicalNoteType(String(row.Type_fr || row.Type_eng || '').trim());
        if (typeName && !grouped[typeName]) grouped[typeName] = [];
      });
      const selectedModeTransport = normalizeHeaderKey(String(previewRow['mode de transport'] || ''));
      const modeMatchesCotation = (candidateRaw?: string) => {
        const candidate = normalizeHeaderKey(String(candidateRaw || ''));
        if (!candidate || !selectedModeTransport) return true;
        return candidate === selectedModeTransport || candidate.includes(selectedModeTransport) || selectedModeTransport.includes(candidate);
      };
      (noteRows || []).forEach((row: any) => {
        if (!modeMatchesCotation(String(row['Mode transport'] || ''))) return;
        const typeName = canonicalNoteType(String(row.Type || '').trim());
        const noteText = String(
          isEnglishCotation
            ? row.Note_eng || row.Note_fr || ''
            : row.Note_fr || row.Note_eng || ''
        ).trim();
        if (!typeName || !noteText) return;
        if (!grouped[typeName]) grouped[typeName] = [];
        if (!grouped[typeName].includes(noteText)) grouped[typeName].push(noteText);
      });
      // Exclusions: afficher aussi les libelles (charges) selon le mode de transport de la cotation.
      const exclusionLabelsFromLibelles: string[] = [];
      const modeMatchedLabelsFallback: string[] = [];
      (allLibelles || []).forEach((row: any) => {
        const categoryRaw = String(row.Categorie || '').trim();
        const categoryKey = normalizeHeaderKey(categoryRaw);
        const isExclusion = categoryKey.includes('exclu') || canonicalNoteType(categoryRaw) === 'Exclusions';
        if (!isExclusion) return;
        if (!modeMatchesCotation(String(row.mode_transport || ''))) return;
        const label = String(
          isEnglishCotation
            ? row.charge_eng || row.charge || ''
            : row.charge || row.charge_eng || ''
        ).trim();
        if (!label) return;
        if (existingQuotationLabels.has(normalizeHeaderKey(label))) return;
        exclusionLabelsFromLibelles.push(label);
      });
      (allLibelles || []).forEach((row: any) => {
        if (!modeMatchesCotation(String(row.mode_transport || ''))) return;
        const label = String(
          isEnglishCotation
            ? row.charge_eng || row.charge || ''
            : row.charge || row.charge_eng || ''
        ).trim();
        if (!label) return;
        if (existingQuotationLabels.has(normalizeHeaderKey(label))) return;
        modeMatchedLabelsFallback.push(label);
      });
      const nextExclusions = exclusionLabelsFromLibelles.length > 0 ? exclusionLabelsFromLibelles : modeMatchedLabelsFallback;
      if (!grouped['Exclusions']) grouped['Exclusions'] = [];
      grouped['Exclusions'] = Array.from(new Set(nextExclusions));
      const bankAccountLines = (sglAccounts || [])
        .map((row: any) => {
          const owner = String(row.Fournisseur || '').trim();
          const bank = String(row.Banque || '').trim();
          const account = String(row.Compte || '').trim();
          const currency = String(row.devise || '').trim();
          return [owner, bank, account, currency].filter(Boolean).join(' / ');
        })
        .filter(Boolean);
      if (!grouped['Comptes bancaires']) grouped['Comptes bancaires'] = [];
      if (bankAccountLines.length > 0) {
        grouped['Comptes bancaires'] = Array.from(new Set(bankAccountLines));
      }
      // Fallback de securite: garantir les types principaux cote preview meme s'ils manquent temporairement en base.
      ['Documents requis', 'Exclusions', 'Note', 'Comptes bancaires'].forEach((typeName) => {
        if (!grouped[typeName]) grouped[typeName] = [];
      });
      Object.keys(grouped).forEach((typeName) => {
        grouped[typeName] = [...grouped[typeName]].sort((a, b) =>
          a.localeCompare(b, isEnglishCotation ? 'en' : 'fr', { sensitivity: 'base' })
        );
      });
      setPreviewAvailableNotesByType(grouped);
      setSelectedPreviewNoteKeys((prev) => {
        const valid = new Set(
          Object.entries(grouped).flatMap(([typeName, notes]) => notes.map((note) => `${typeName}:::${note}`))
        );
        return prev.filter((key) => valid.has(key));
      });
  }, [previewRow, previewQuotationDetails]);

  useEffect(() => {
    if (!previewRow) return;
    void loadPreviewNoteOptions();
  }, [previewRow?.id, previewRow?.Langue, previewRow?.langue, previewRow?.['mode de transport'], previewQuotationDetails, loadPreviewNoteOptions]);

  const confirmAddSelectedPreviewNotes = () => {
    if (selectedPreviewNoteKeys.length === 0) return;
    setPreviewNoteSections((prev) => {
      const next = prev.map((section) => ({ ...section, notes: [...section.notes] }));
      selectedPreviewNoteKeys.forEach((key) => {
        const [type, ...rest] = key.split(':::');
        const noteText = rest.join(':::').trim();
        const typeName = String(type || '').trim();
        if (!typeName || !noteText) return;
        const idx = next.findIndex((section) => section.type === typeName);
        if (idx < 0) {
          next.push({ type: typeName, notes: [noteText] });
          return;
        }
        if (!next[idx].notes.includes(noteText)) next[idx].notes.push(noteText);
      });
      return next;
    });
    setSelectedPreviewNoteKeys([]);
    setShowAddNoteModal(false);
  };

  const mergePreviewSectionsWithSelection = useCallback(
    (sections: CotationNoteSection[], selectedKeys: string[]) => {
      if (selectedKeys.length === 0) return sections;
      const next = sections.map((section) => ({ ...section, notes: [...section.notes] }));
      selectedKeys.forEach((key) => {
        const [type, ...rest] = key.split(':::');
        const noteText = rest.join(':::').trim();
        const typeName = String(type || '').trim();
        if (!typeName || !noteText) return;
        const idx = next.findIndex((section) => section.type === typeName);
        if (idx < 0) {
          next.push({ type: typeName, notes: [noteText] });
          return;
        }
        if (!next[idx].notes.includes(noteText)) next[idx].notes.push(noteText);
      });
      return next;
    },
    []
  );

  const openAddPreviewNotesModal = () => {
    const fromExisting = previewNoteSections.flatMap((section) =>
      (section.notes || []).map((note) => `${String(section.type || '').trim()}:::${String(note || '').trim()}`)
    );
    const canSeedDefaults =
      previewRow != null &&
      isStructuredColumnEmpty(previewRow.debours) &&
      isStructuredColumnEmpty(previewRow.prestations) &&
      isStructuredColumnEmpty(previewRow.headers) &&
      isStructuredColumnEmpty(previewRow.note);
    const comptesByDefault = canSeedDefaults
      ? (previewAvailableNotesByType['Comptes bancaires'] || []).map((note) => `Comptes bancaires:::${note}`)
      : [];
    setSelectedPreviewNoteKeys(Array.from(new Set([...fromExisting, ...comptesByDefault])).filter((key) => {
      const [type, ...rest] = key.split(':::');
      const note = rest.join(':::').trim();
      return Boolean(type && note);
    }));
    setShowAddNoteModal(true);
  };

  // Duplication d'une cotation existante.
  const duplicateRow = async (row: Cotation) => {
    if (!canDuplicateRowAction) {
      Swal.fire('Info', "Vous n'avez pas la permission de dupliquer une cotation.", 'info');
      return;
    }
    const generatedCode = await getNextCotationCode();
    setNextCode(generatedCode);
    setSelectedFiles([]);
    setEditingRow(null);
    setIsDuplicateCreation(true);
    setForm({
      ...EMPTY_FORM,
      ...row,
      client: getClientDisplayName(row.client) || '',
      code: generatedCode,
      Scope: row.Scope || row.scope || '',
      Region: row.Region || row.region || '',
      Deadline: row.Deadline || row.deadline || '',
      Langue: row.Langue || row.langue || '',
      date_reception: nowDateTimeLocalValue(),
      hasfile: '',
    });
    setModalMode('create');
  };

  const showFiles = (row: Cotation) => {
    const files = parseStoredFiles(row.hasfile);
    setFilesViewer({ row, files });
    setActivePreviewFile(files[0] || '');
    setActivePreviewUrl('');
    setPreviewUrlError('');
  };

  const closeModal = () => {
    setModalMode(null);
    setEditInfoOnlyMode(false);
    setCreateFromTemplate(false);
    setIsDuplicateCreation(false);
    setEditingRow(null);
    setForm(EMPTY_FORM);
    setSelectedFiles([]);
    setNextCode('');
    setClientPocOptions([]);
    setSelectedPocId(null);
  };

  useEffect(() => {
    const loadClientPocs = async () => {
      const clientName = String(form.client || '').trim();
      if (!clientName || modalMode === null) {
        setClientPocOptions([]);
        setSelectedPocId(null);
        return;
      }
      const { data: clientRows } = await supabase
        .from('clients')
        .select('id, nom')
        .ilike('nom', clientName)
        .limit(1);
      const clientId = Number(clientRows?.[0]?.id || 0);
      if (!clientId) {
        setClientPocOptions([]);
        setSelectedPocId(null);
        return;
      }
      const { data: pocs } = await supabase
        .from('client_poc')
        .select('id, nom_complet, email, contact')
        .eq('id_client', clientId)
        .order('nom_complet', { ascending: true });
      const options = (pocs || []).map((row: any) => ({
        id: Number(row.id),
        nom_complet: String(row.nom_complet || ''),
        email: row.email ? String(row.email) : '',
        contact: row.contact ? String(row.contact) : '',
      }));
      setClientPocOptions(options);
      if (!options.some((opt) => opt.id === selectedPocId)) {
        setSelectedPocId(options[0]?.id || null);
      }
    };
    void loadClientPocs();
  }, [form.client, modalMode, selectedPocId]);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [contextMenu]);

  useEffect(() => {
    const loadPreviewUrl = async () => {
      if (!filesViewer || !activePreviewFile) {
        setActivePreviewUrl('');
        setPreviewUrlError('');
        return;
      }
      setLoadingPreviewUrl(true);
      setPreviewUrlError('');
      try {
        const { data: signedData, error: signedError } = await supabase.storage
          .from('cotation_docs_filles')
          .createSignedUrl(activePreviewFile, 3600);
        if (!signedError && signedData?.signedUrl) {
          setActivePreviewUrl(signedData.signedUrl);
          return;
        }
        const { data: publicData } = supabase.storage
          .from('cotation_docs_filles')
          .getPublicUrl(activePreviewFile);
        if (publicData?.publicUrl) {
          setActivePreviewUrl(publicData.publicUrl);
          return;
        }
        setPreviewUrlError("Impossible de générer l'URL de prévisualisation.");
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Impossible d'ouvrir ce fichier.";
        setPreviewUrlError(message);
      } finally {
        setLoadingPreviewUrl(false);
      }
    };
    void loadPreviewUrl();
  }, [filesViewer, activePreviewFile]);

  // Validation + sauvegarde (insert/update) avec upload de pieces jointes.
  const saveRow = async () => {
    if (modalMode === 'edit' && editingRow && !canMutateCotation(editingRow)) {
      Swal.fire('Info', "Cette cotation est en attente de validation et ne peut pas être modifiée.", 'info');
      return;
    }
    if (!form.code || !form.client || !form.Region || !form.service_vendu || !form.gestionnaire_cotation || !form.nature || !form.categorie_nature || !form['mode de transport'] || !form.mouvement || !form.date_reception || !form.Deadline || !form.validité || !form.Langue) {
      Swal.fire('Info', 'Veuillez remplir tous les champs obligatoires marqués *.', 'info');
      return;
    }
    const validiteAsNumber = Number(form.validité);
    if (!Number.isInteger(validiteAsNumber) || validiteAsNumber <= 0) {
      Swal.fire('Info', 'Le champ Validité doit être un entier positif.', 'info');
      return;
    }
    const nextCode = String(form.code || '').trim();
    if (!nextCode) {
      Swal.fire('Info', 'Le code de cotation est obligatoire.', 'info');
      return;
    }
    try {
      const { data: existingWithCode, error: existingCodeError } = await supabase
        .from('cotation')
        .select('id')
        .eq('code', nextCode)
        .limit(5);
      if (existingCodeError) throw existingCodeError;
      const duplicateExists = (existingWithCode || []).some((row: any) => {
        if (modalMode !== 'edit' || editingRow?.id === undefined) return true;
        return String(row.id) !== String(editingRow.id);
      });
      if (duplicateExists) {
        Swal.fire('Info', `Le code de cotation "${nextCode}" existe déjà. Veuillez utiliser un autre code.`, 'info');
        return;
      }
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Impossible de vérifier le code de cotation.', 'error');
      return;
    }

    setSaving(true);
    try {
      const filePaths: string[] = [];
      const failedUploads: string[] = [];
      if (selectedFiles.length > 0) {
        for (const file of selectedFiles) {
          const safeName = sanitizeFileName(file.name);
          const filePath = `${form.code}/${Date.now()}-${safeName}`;
          const { error: uploadError } = await supabase.storage.from('cotation_docs_filles').upload(filePath, file, { upsert: false });
          if (uploadError) {
            console.error('[cotation-upload-error]', uploadError);
            failedUploads.push(file.name);
          } else {
            filePaths.push(filePath);
          }
        }
      }

      const existingFilePaths = modalMode === 'edit' ? parseStoredFiles(editingRow?.hasfile) : [];
      const mergedFilePaths = [...existingFilePaths, ...filePaths];
      const selectedPoc = clientPocOptions.find((poc) => poc.id === selectedPocId);
      const initialCreateStatus = isDuplicateCreation ? 'Draft' : 'todo';
      const payload = {
        code: form.code || null,
        Scope: form.Scope || null,
        region: form.Region || null,
        devise: form.devise || null,
        service_vendu: form.service_vendu || null,
        gestionnaire_cotation: form.gestionnaire_cotation || agent?.email || null,
        nature: form.nature || null,
        categorie_nature: form.categorie_nature || null,
        client: buildClientField(form.client || '', selectedPoc || null),
        mouvement: form.mouvement || null,
        'mode de transport': form['mode de transport'] || null,
        'Réference mail': form['Réference mail'] || null,
        note: modalMode === 'edit' ? editingRow?.note || null : (form.note || null),
        deadline: form.Deadline || null,
        langue: form.Langue || null,
        validité: String(validiteAsNumber),
        statut: modalMode === 'create' ? initialCreateStatus : 'Draft',
        validation_commercial: null,
        validation_operation: null,
        validation_dg: null,
        hasfile: mergedFilePaths.length ? JSON.stringify(mergedFilePaths) : null,
        created_at: form.date_reception ? new Date(form.date_reception).toISOString() : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (modalMode === 'edit' && editingRow?.id !== undefined) {
        const { error } = await supabase.from('cotation').update(payload).eq('id', editingRow.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('cotation').insert({
          ...payload,
          headers: form.headers || null,
          debours: form.debours || null,
          prestations: form.prestations || null,
        });
        if (error) throw error;
      }
      if (modalMode === 'edit' && editingRow?.id !== undefined && previewRow?.id === editingRow.id) {
        setPreviewRow((prev) =>
          prev
            ? {
                ...prev,
                code: form.code || prev.code,
                Scope: form.Scope || prev.Scope || '',
                scope: form.Scope || prev.scope || '',
                Region: form.Region || prev.Region || '',
                region: form.Region || prev.region || '',
                devise: form.devise || prev.devise || '',
                service_vendu: form.service_vendu || prev.service_vendu || '',
                gestionnaire_cotation: form.gestionnaire_cotation || prev.gestionnaire_cotation || '',
                nature: form.nature || prev.nature || '',
                categorie_nature: form.categorie_nature || prev.categorie_nature || '',
                client: buildClientField(form.client || '', selectedPoc || null),
                mouvement: form.mouvement || prev.mouvement || '',
                'mode de transport': form['mode de transport'] || prev['mode de transport'] || '',
                'Réference mail': form['Réference mail'] || prev['Réference mail'] || '',
                Deadline: form.Deadline || prev.Deadline || '',
                deadline: form.Deadline || prev.deadline || '',
                Langue: form.Langue || prev.Langue || '',
                langue: form.Langue || prev.langue || '',
                validité: String(validiteAsNumber),
                statut: 'Draft',
                hasfile: mergedFilePaths.length ? JSON.stringify(mergedFilePaths) : prev.hasfile,
                updated_at: new Date().toISOString(),
              }
            : prev
        );
      }
      await fetchRows();
      if (failedUploads.length > 0) {
        Swal.fire(
          'Partiellement enregistré',
          `La cotation est enregistrée, mais ces fichiers n'ont pas pu être uploadés (RLS/Storage): ${failedUploads.join(', ')}`,
          'warning'
        );
      } else {
        Swal.fire('Succes', 'Donnees enregistrees.', 'success');
      }
      if (modalMode === 'create') {
        closeModal();
        onNavigateMenu?.(initialCreateStatus === 'todo' ? 'ao-cotations-demande' : 'ao-cotations-draft');
      }
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Echec de sauvegarde', 'error');
    } finally {
      setSaving(false);
    }
  };

  const markRowAsWon = async (row: Cotation) => {
    if (row.id === undefined) return;
    try {
      const { error } = await supabase
        .from('cotation')
        .update({ statut: 'Gagné', updated_at: new Date().toISOString() })
        .eq('id', row.id);
      if (error) throw error;
      setContextMenu(null);
      void notifyByEmail('gagnee', { ...row, statut: 'Gagné' });
      await fetchRows();
      Swal.fire('Succès', 'Cotation marquée comme gagnée.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || "Impossible de marquer la cotation comme gagnée.", 'error');
    }
  };

  const validateRowStatus = async (row: Cotation) => {
    if (!row.id) return;
    const statusKey = normalizeHeaderKey(String(row.statut || ''));
    const isLevel1 = statusKey.includes(normalizeHeaderKey('en attente validation niveau 1'));
    const isLevel2 = statusKey.includes(normalizeHeaderKey('en attente validation niveau 2'));
    if (!isLevel1 && !isLevel2) return;
    if (!canCurrentUserActAsSelectedValidator(row)) {
      Swal.fire('Info', "Vous n'êtes pas le validateur sélectionné pour cette étape.", 'info');
      return;
    }
    const canLevel2OverrideAtLevel1 = isLevel1 && canValidateLevel2Action;
    if (isLevel1 && !canValidateLevel1Action && !canLevel2OverrideAtLevel1) {
      Swal.fire('Info', "Vous n'avez pas la permission de valider cette étape.", 'info');
      return;
    }
    if (isLevel2 && !canValidateLevel2Action) {
      Swal.fire('Info', "Vous n'avez pas la permission de valider le niveau 2.", 'info');
      return;
    }
    const nextStatus = isLevel2 || canLevel2OverrideAtLevel1
      ? 'Validée'
      : 'En attente validation niveau 2';
    const validationPatch: Partial<Cotation> = (isLevel2 || canLevel2OverrideAtLevel1)
      ? { validation_dg: withValidationDateTime(row.validation_dg) }
      : { validation_commercial: withValidationDateTime(row.validation_commercial) };
    const { error } = await supabase
      .from('cotation')
      .update({ statut: nextStatus, ...validationPatch, updated_at: new Date().toISOString() })
      .eq('id', row.id);
    if (error) {
      Swal.fire('Erreur', error.message || 'Validation impossible.', 'error');
      return;
    }
    if (previewRow?.id === row.id) {
      setPreviewRow((prev) => (prev ? { ...prev, ...validationPatch, statut: nextStatus } : prev));
    }
    setContextMenu(null);
    void notifyByEmail('validation', { ...row, ...validationPatch, statut: nextStatus });
    await fetchRows();
    Swal.fire('Succès', `Cotation passée en ${nextStatus}.`, 'success');
  };
  const canCreateNewReject = Boolean(
    previewRow &&
    isAwaitingValidationForReject(previewRow.statut) &&
    canCurrentUserActAsSelectedValidator(previewRow)
  );

  const createFinancialSheetFromRow = async (row: Cotation) => {
    setContextMenu(null);
    await Swal.fire(
      'Information',
      `La fiche financière pour ${row.code || 'cette cotation'} sera disponible dans la prochaine étape.`,
      'info'
    );
  };

  const deleteRow = async (row: Cotation) => {
    if (row.id === undefined) return;
    const result = await Swal.fire({
      title: 'Supprimer cette cotation ?',
      text: `${row.code || 'Cette cotation'} sera supprimée définitivement.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler',
      confirmButtonColor: '#dc2626',
    });
    if (!result.isConfirmed) return;
    try {
      const { error } = await supabase.from('cotation').delete().eq('id', row.id);
      if (error) throw error;
      setContextMenu(null);
      await fetchRows();
      Swal.fire('Succès', 'Cotation supprimée.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Suppression impossible.', 'error');
    }
  };

  const cancelRow = async (row: Cotation) => {
    if (row.id === undefined) return;
    const result = await Swal.fire({
      title: 'Annuler cette cotation ?',
      input: 'textarea',
      inputLabel: "Raison de l'annulation",
      inputPlaceholder: 'Saisissez la raison...',
      inputAttributes: { 'aria-label': "Raison de l'annulation" },
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Confirmer annulation',
      cancelButtonText: 'Retour',
      confirmButtonColor: '#dc2626',
      inputValidator: (value) => (!String(value || '').trim() ? 'La raison est obligatoire' : null),
    });
    if (!result.isConfirmed) return;
    const reason = String(result.value || '').trim();
    const existingHistory = parseRejectionHistory(row.rejet);
    const nextEntry: RejectionHistoryEntry = {
      rejected_at: new Date().toISOString(),
      validator_email: String(agent?.email || ''),
      validator_name: String(agent?.Nom || agent?.email || ''),
      reason: `[ANNULATION] ${reason}`,
    };
    const nextRejet = JSON.stringify([...existingHistory, nextEntry]);
    try {
      const { error } = await supabase
        .from('cotation')
        .update({ statut: 'Annulée', rejet: nextRejet, updated_at: new Date().toISOString() })
        .eq('id', row.id);
      if (error) throw error;
      setContextMenu(null);
      await fetchRows();
      Swal.fire('Succès', 'Cotation annulée.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || "Annulation impossible.", 'error');
    }
  };

  if (!canView('ao-cotations') && !canView('paramettre')) {
    return <AccessDenied message="Vous n'avez pas acces aux cotations." />;
  }

  return (
    <div className="bg-white min-h-screen">
      {/* Header: titre + actions globales + onglets region */}
      <div className="bg-gray-200 border-b border-gray-300 px-2 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-gray-900">{menuTitle}</h1>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher..."
                className="w-72 pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <button
              onClick={fetchRows}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-gray-500 to-gray-600"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Actualiser
            </button>
            {canCreateRow && (
              <button
                onClick={openCreateModal}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-indigo-500 to-blue-600"
              >
                <Plus size={16} />
                Nouveau
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 mb-[-10px] flex flex-wrap items-center">
          {regionTabs.map((region) => {
            const isActive = selectedRegion === region;
            const count = region === 'all'
              ? rowsForRegionCounters.length
              : rowsForRegionCounters.filter((row) => String(row.Region || row.region || '').trim() === region).length;
            return (
              <button
                key={region}
                onClick={() => setSelectedRegion(region)}
                className={`rounded-t-md px-3 py-1.5 text-xs font-semibold ${
                  isActive
                    ? 'bg-white text-gray-900'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span>{region === 'all' ? 'Vue globale' : region}</span>
                  <span className={`inline-flex min-w-4 items-center justify-center rounded-full px-1 py-0 text-[9px] font-bold leading-4 ${
                    isActive ? 'bg-red-500 text-white' : 'bg-slate-500 text-white'
                  }`}>
                    {count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tableau principal des cotations */}
      <div className="p-3">
        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="min-w-full text-xs">
            <thead className="bg-gray-100 text-gray-700">
              <tr>
                <th className="px-3 py-2 text-left">N°</th>
                <th className="px-3 py-2 text-left">Date réception</th>
                <th className="px-3 py-2 text-left">Code</th>
                <th className="px-3 py-2 text-left">Préparé par</th>
                <th className="px-3 py-2 text-left">Client</th>
                <th className="px-3 py-2 text-left">Catégorie des natures</th>
                <th className="px-3 py-2 text-left">Service vendu</th>
                <th className="px-3 py-2 text-left">Mode transport</th>
                <th className="px-3 py-2 text-left">Vente</th>
                <th className="px-3 py-2 text-left">Achat</th>
                <th className="px-3 py-2 text-left">Marge</th>
                <th className="px-3 py-2 text-left">Statut</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={12} className="px-3 py-10 text-center text-gray-500">Chargement...</td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-3 py-2">
                    <AnimatedEmptyState compact />
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, index) => {
                  const financials = rowFinancials.get(String(row.id ?? row.code ?? index)) || { vente: 0, achat: 0, margePct: 0 };
                  return (
                    <tr
                      key={String(row.id ?? index)}
                      className={`border-t border-gray-100 hover:bg-gray-50 ${isRejectedStatus(row.statut) ? 'border-l-4 border-l-red-600' : ''}`}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, row });
                      }}
                    >
                      <td className="px-3 py-2">{index + 1}</td>
                      <td className="px-3 py-2">{row.created_at ? new Date(row.created_at).toLocaleString('fr-FR') : '-'}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => openViewDetails(row)}
                          className="font-semibold text-indigo-700 underline-offset-2 hover:underline"
                        >
                          {row.code || '-'}
                        </button>
                      </td>
                      <td className="px-3 py-2">{getPreparedByLabel(row.gestionnaire_cotation)}</td>
                      <td className="px-3 py-2">{getClientDisplayName(row.client) || '-'}</td>
                      <td className="px-3 py-2">{row.categorie_nature || '-'}</td>
                      <td className="px-3 py-2">{row.service_vendu || '-'}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getTransportBadgeClass(row['mode de transport'])}`}>
                          {row['mode de transport'] || '-'}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-bold">{formatMoneyCell(financials.vente)}</td>
                      <td className="px-3 py-2 font-bold">{formatMoneyCell(financials.achat)}</td>
                      <td className="px-3 py-2 font-bold">
                        {formatMoneyCell(financials.vente - financials.achat)} ({formatPercentCell(financials.margePct)})
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusBadgeClass(row.statut)}`}>
                          {getDisplayStatusLabel(row.statut)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isCreateOnlyEntry && modalMode === 'create' && (
        <div className="pointer-events-none fixed inset-0 z-[65] backdrop-blur-[2px]" />
      )}

      {/* Menu contextuel sur clic droit (actions ligne) */}
      {contextMenu && (
        <div
          className="fixed z-50 w-56 rounded-md border border-slate-200 bg-white shadow-xl"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <div className="px-3 py-2 text-xs font-semibold text-slate-500 border-b border-slate-200 bg-slate-50">
            {contextMenu.row.code || 'Cotation'}
          </div>
          <button
            onClick={() => {
              openViewDetails(contextMenu.row);
              setContextMenu(null);
            }}
            className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100 hover:scale-[1.02] active:scale-[0.99]"
          >
            <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
            <span className="flex items-center gap-2">
              <Eye size={14} />
              Visualiser
            </span>
          </button>
          {canProcessRow && showProcessAction && canMutateCotation(contextMenu.row) && (
            <button
              onClick={() => {
                openEditModal(contextMenu.row);
                setContextMenu(null);
              }}
              className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100 hover:scale-[1.02] active:scale-[0.99]"
            >
              <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
              <span className="flex items-center gap-2">
                <ClipboardEdit size={14} />
                Traiter
              </span>
            </button>
          )}
          {canDuplicateRowAction && (
            <button
              onClick={() => {
                duplicateRow(contextMenu.row);
                setContextMenu(null);
              }}
              className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100 hover:scale-[1.02] active:scale-[0.99]"
            >
              <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
              <span className="flex items-center gap-2">
                <Copy size={14} />
                Dupliquer
              </span>
            </button>
          )}
          <button
            onClick={() => {
              showFiles(contextMenu.row);
              setContextMenu(null);
            }}
            className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100 hover:scale-[1.02] active:scale-[0.99]"
          >
            <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
            <span className="flex items-center gap-2">
              <FolderOpen size={14} />
              Fichier
            </span>
          </button>
          {canMarkAsWon && showMarkAsWonAction && (
            <button
              onClick={() => void markRowAsWon(contextMenu.row)}
              className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100 hover:scale-[1.02] active:scale-[0.99]"
            >
              <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
              <span className="flex items-center gap-2">
                <Trophy size={14} />
                Marquer comme gagné
              </span>
            </button>
          )}
          {canCurrentUserValidateRow(contextMenu.row) && (
            <button
              onClick={() => void validateRowStatus(contextMenu.row)}
              className="group relative w-full px-3 py-2 text-left text-sm text-indigo-700 transition-all duration-200 hover:bg-indigo-50 hover:scale-[1.02] active:scale-[0.99]"
            >
              <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-indigo-300"></span>
              <span className="flex items-center gap-2">
                <CheckCircle2 size={14} />
                Valider
              </span>
            </button>
          )}
          {canCreateFinancialSheet && showCreateFinancialSheetAction && (
            <button
              onClick={() => void createFinancialSheetFromRow(contextMenu.row)}
              className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100 hover:scale-[1.02] active:scale-[0.99]"
            >
              <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
              <span className="flex items-center gap-2">
                <FilePlus2 size={14} />
                Créer la fiche financière
              </span>
            </button>
          )}
          {canDeleteRowAction && !isWonStatus(contextMenu.row.statut) && (
            <button
              onClick={() => void cancelRow(contextMenu.row)}
              className="group relative w-full px-3 py-2 text-left text-sm text-amber-700 transition-all duration-200 hover:bg-amber-50 hover:scale-[1.02] active:scale-[0.99]"
            >
              <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-amber-300"></span>
              <span className="flex items-center gap-2">
                <X size={14} />
                Annuler
              </span>
            </button>
          )}
          {canDeleteRowAction && (
            <button
              onClick={() => void deleteRow(contextMenu.row)}
              className="group relative w-full px-3 py-2 text-left text-sm text-rose-700 transition-all duration-200 hover:bg-rose-50 hover:scale-[1.02] active:scale-[0.99]"
            >
              <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
              <span className="flex items-center gap-2">
                <Trash2 size={14} />
                Supprimer
              </span>
            </button>
          )}
        </div>
      )}
      {/* Modal de visualisation des fichiers joints */}
      {filesViewer && (
        <div className="fixed inset-0 z-[90] overflow-y-auto bg-black/60 p-4 md:p-8">
          <div className="mx-auto flex h-full w-full max-w-6xl flex-col rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-800">
                Fichiers - {filesViewer.row.code || '-'}
              </h3>
              <button
                onClick={() => {
                  setFilesViewer(null);
                  setActivePreviewFile('');
                  setActivePreviewUrl('');
                  setPreviewUrlError('');
                }}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            {filesViewer.files.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Aucun fichier joint.
              </div>
            ) : (
              <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[280px_1fr]">
                <div className="border-r border-slate-200 p-3">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Fichiers</div>
                  <div className="space-y-1 overflow-auto">
                    {filesViewer.files.map((path) => {
                      const isActive = path === activePreviewFile;
                      return (
                        <button
                          key={path}
                          type="button"
                          onClick={() => setActivePreviewFile(path)}
                          className={`w-full rounded-md px-3 py-2 text-left text-sm ${
                            isActive ? 'bg-indigo-100 text-indigo-800' : 'hover:bg-slate-100 text-slate-700'
                          }`}
                          title={getFileDisplayName(path)}
                        >
                          {getFileDisplayName(path)}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="h-full min-h-0 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="truncate text-xs font-semibold text-slate-600" title={getFileDisplayName(activePreviewFile)}>
                      {activePreviewFile ? getFileDisplayName(activePreviewFile) : 'Aucun fichier selectionne'}
                    </div>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const currentIndex = filesViewer.files.findIndex((path) => path === activePreviewFile);
                          if (currentIndex <= 0) return;
                          setActivePreviewFile(filesViewer.files[currentIndex - 1]);
                        }}
                        disabled={filesViewer.files.findIndex((path) => path === activePreviewFile) <= 0}
                        className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Precedent
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const currentIndex = filesViewer.files.findIndex((path) => path === activePreviewFile);
                          if (currentIndex < 0 || currentIndex >= filesViewer.files.length - 1) return;
                          setActivePreviewFile(filesViewer.files[currentIndex + 1]);
                        }}
                        disabled={
                          filesViewer.files.findIndex((path) => path === activePreviewFile) < 0 ||
                          filesViewer.files.findIndex((path) => path === activePreviewFile) >= filesViewer.files.length - 1
                        }
                        className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Suivant
                      </button>
                    </div>
                  </div>
                  <div className="h-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    {loadingPreviewUrl ? (
                      <div className="flex h-full items-center justify-center text-sm text-slate-500">
                        Chargement du fichier...
                      </div>
                    ) : previewUrlError ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm text-rose-600">
                        <div>{previewUrlError}</div>
                      </div>
                    ) : activePreviewUrl ? (
                      <iframe
                        src={activePreviewUrl}
                        title={`Aperçu ${getFileDisplayName(activePreviewFile)}`}
                        className="h-full w-full bg-white"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-slate-500">
                        Sélectionnez un fichier à visualiser.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <CotationPreviewModal
        isOpen={Boolean(previewRow)}
        mode="view"
        isEditMode={previewEditMode}
        row={previewRow}
        documents={parseStoredFiles(previewRow?.hasfile)}
        addingDocuments={addingPreviewDocuments}
        clientAddress={previewClientAddress}
        pocOptions={previewPocOptions}
        selectedPocId={previewSelectedPocId}
        fallbackPocEmail={parsePocFromClient(previewRow?.client)?.poc_email}
        noteSections={previewNoteSections}
        onOpenAddNotesModal={() => openAddPreviewNotesModal()}
        showAddNotesModal={showAddNoteModal}
        onCloseAddNotesModal={() => {
          setShowAddNoteModal(false);
          setSelectedPreviewNoteKeys([]);
        }}
        availableNotesByType={previewAvailableNotesByType}
        selectedNoteKeys={selectedPreviewNoteKeys}
        onToggleNoteSelection={(key) =>
          setSelectedPreviewNoteKeys((prev) =>
            prev.includes(key) ? prev.filter((value) => value !== key) : [...prev, key]
          )
        }
        onRefreshNoteType={() => {
          void loadPreviewNoteOptions();
        }}
        onSetTypeNoteSelection={(typeName, checked) => {
          const typeKeys = (previewAvailableNotesByType[typeName] || []).map((note) => `${typeName}:::${note}`);
          setSelectedPreviewNoteKeys((prev) => {
            if (checked) return Array.from(new Set([...prev, ...typeKeys]));
            return prev.filter((key) => !typeKeys.includes(key));
          });
        }}
        onConfirmAddNotes={() => confirmAddSelectedPreviewNotes()}
        onRemoveNote={(typeName, noteText) => {
          setPreviewNoteSections((prev) =>
            prev
              .map((section) => {
                if (section.type !== typeName) return section;
                return {
                  ...section,
                  notes: (section.notes || []).filter((note) => String(note || '').trim() !== String(noteText || '').trim()),
                };
              })
              .filter((section) => (section.notes || []).length > 0)
          );
        }}
        getPreparedByLabel={getPreparedByLabel}
        onClose={closePreview}
        onSelectPoc={(id) => setPreviewSelectedPocId(id)}
        onPatchScope={(nextScope) =>
          setPreviewRow((prev) =>
            prev
              ? {
                  ...prev,
                  Scope: nextScope,
                  scope: nextScope,
                }
              : prev
          )
        }
        onRefreshAllData={() => void refreshPreviewAllData()}
        onActivateEdit={() => {
          if (!previewRow || !canMutateCotation(previewRow)) {
            Swal.fire('Info', "Cette cotation est en attente de validation et ne peut pas être modifiée.", 'info');
            return;
          }
          setPreviewEditMode(true);
        }}
        onEditInformation={() => {
          if (!previewRow || !canMutateCotation(previewRow)) {
            Swal.fire('Info', "Cette cotation est en attente de validation et ne peut pas être modifiée.", 'info');
            return;
          }
          openEditModal(previewRow);
        }}
        canUpdateCotation={Boolean(previewRow && canMutateCotation(previewRow))}
        canSubmitCotation={Boolean(previewRow && !isPendingValidationStatus(previewRow.statut) && canSubmitCotationAction)}
        canDuplicateCotation={canDuplicateRowAction}
        canValidateCotation={canCurrentUserValidateRow(previewRow)}
        showPrimaryCotationActions={Boolean(previewRow && canMutateCotation(previewRow))}
        showWonAction={Boolean(previewRow && isValidatedStatus(previewRow.statut))}
        showRejectAction={Boolean(previewRow && !isRejectedStatus(previewRow.statut) && isAwaitingValidationForReject(previewRow.statut) && canCurrentUserActAsSelectedValidator(previewRow))}
        canShowRejectHistory={Boolean(parseRejectionHistory(previewRow?.rejet).length > 0)}
        onDuplicateCotation={() => {
          if (!previewRow) return;
          duplicateRow(previewRow);
        }}
        onSaveCotation={() => void savePreviewRow()}
        onSubmitCotation={() => void openSubmitValidationPanel()}
        onValidateCotation={() => void validatePreviewRow()}
        onOpenRejectSidebar={() => {
          setRejectReason('');
          setRejectSidebarMode(canCreateNewReject ? 'new' : 'history');
          setClosingRejectValidationPanel(false);
          setShowRejectValidationPanel(true);
        }}
        onOpenRejectHistory={() => {
          setRejectSidebarMode('history');
          setClosingRejectValidationPanel(false);
          setShowRejectValidationPanel(true);
        }}
        onAddDocuments={(files) => void addDocumentsToPreview(files)}
        onOpenDocumentViewer={(selectedPath) => {
          if (!previewRow) return;
          const files = parseStoredFiles(previewRow.hasfile);
          if (files.length === 0) return;
          setFilesViewer({ row: previewRow, files });
          setActivePreviewFile(files.includes(selectedPath) ? selectedPath : files[0]);
          setPreviewUrlError('');
        }}
        cargoHeaders={previewCargoHeaders}
        onChangeCargoHeaderValue={(index, value) =>
          setPreviewCargoHeaders((prev) => {
            const nextHeaders = applyCifCalculation(prev.map((item, i) => (i === index ? { ...item, value } : item)));
            setPreviewQuotationDetails((rows) =>
              rows.map((row) => {
                const linkedHeader = String(row.linkedHeader || '').trim();
                if (!linkedHeader) return row;
                const qty = resolveLinkedHeaderQtyFromHeaders(nextHeaders, linkedHeader);
                return recomputeQuotationRow({ ...row, qty });
              })
            );
            return nextHeaders;
          })
        }
        onRefreshCargoHeaders={() => void refreshPreviewCargoHeaders()}
        refreshingCargoHeaders={refreshingPreviewHeaders}
        onOpenCbmCalculator={() => void openCbmModal()}
        savingCotation={savingPreviewCotation}
        quotationDetails={previewQuotationDetails}
        loadingQuotationDetails={loadingPreviewQuotationDetails}
        terminalValues={previewTerminalValues}
        terminalOptions={previewTerminalOptions}
        headerLinkOptions={previewHeaderLinkOptions}
        uomSymbolByUom={previewUomSymbolByUom}
        onChangeQuotationDetailValue={(index, field, value) =>
          setPreviewQuotationDetails((prev) =>
            prev.map((item, i) => {
              if (i !== index) return item;
              if (field === 'unit') return { ...item, unit: value };
              const normalized = value.replace(',', '.').trim();
              const parsed = Number(normalized);
              return recomputeQuotationRow({
                ...item,
                [field]: Number.isFinite(parsed) ? parsed : 0,
              });
            })
          )
        }
        onRemoveQuotationDetailLine={(index) =>
          setPreviewQuotationDetails((prev) => prev.filter((_, i) => i !== index))
        }
        onRemoveQuotationDetailCategory={(category) =>
          setPreviewQuotationDetails((prev) => prev.filter((item) => item.category !== category))
        }
        onRemoveAllQuotationDetails={() => {
          void Swal.fire({
            title: 'Retirer tous les libellés ?',
            text: 'Toutes les lignes seront retirées de cette cotation. Enregistrez pour appliquer en base.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#b91c1c',
            cancelButtonText: 'Annuler',
            confirmButtonText: 'Tout retirer',
          }).then((result) => {
            if (result.isConfirmed) setPreviewQuotationDetails([]);
          });
        }}
        onMoveQuotationDetailLine={(index, direction) => {
          setPreviewQuotationDetails((prev) => {
            const catKey = (r: QuotationDetailLine) => r.category || 'Sans categorie';
            const row = prev[index];
            if (!row) return prev;
            const cat = catKey(row);
            const indicesInCategory = prev.map((r, i) => (catKey(r) === cat ? i : -1)).filter((i) => i >= 0);
            const pos = indicesInCategory.indexOf(index);
            if (pos < 0) return prev;
            const neighbor = indicesInCategory[pos + (direction === 'up' ? -1 : 1)];
            if (neighbor === undefined) return prev;
            const next = [...prev];
            [next[index], next[neighbor]] = [next[neighbor], next[index]];
            return next;
          });
        }}
        onPatchQuotationDetailLine={(index, patch) =>
          setPreviewQuotationDetails((prev) =>
            prev.map((item, i) => {
              if (i !== index) return item;
              const next = { ...item, ...patch };
              if (previewIsExonerationRegime) next.hasVat = false;
              return recomputeQuotationRow(next);
            })
          )
        }
        onPersistQuotationDetailLine={async (index, patch) => {
          const line = previewQuotationDetails[index];
          const numericId = Number(line?.id);
          if (!line || !Number.isFinite(numericId) || numericId <= 0) return true;
          const { data: categoriesRef } = await supabase
            .from('categorie_libelle')
            .select('categorie, categorie_eng');
          const resolveCategoryFr = (value?: string) => {
            const raw = String(value || '').trim();
            if (!raw) return null;
            const target = raw.toLowerCase();
            const match = (categoriesRef || []).find((item: any) => {
              const fr = String(item.categorie || '').trim().toLowerCase();
              const en = String(item.categorie_eng || '').trim().toLowerCase();
              return target === fr || target === en;
            });
            return match?.categorie || raw;
          };
          const payload = {
            charge: patch.designation ?? line.designation ?? null,
            charge_eng: patch.designation_en ?? line.designation_en ?? null,
            uom: patch.unit ?? line.unit ?? null,
            montant_vente: Number.isFinite(Number(patch.up)) ? Number(patch.up) : line.up,
            montant_achat: Number.isFinite(Number(patch.upBuy)) ? Number(patch.upBuy) : line.upBuy,
            tva: previewIsExonerationRegime ? false : (typeof patch.hasVat === 'boolean' ? patch.hasVat : line.hasVat),
            Categorie: resolveCategoryFr(patch.category ?? line.category) || null,
            linkedheader: patch.linkedHeader ?? line.linkedHeader ?? null,
            updated_at: new Date().toISOString(),
          };
          Swal.fire({
            title: 'Mise à jour du libellé...',
            html: LOGISTICS_SWAL_LOADER_HTML,
            allowOutsideClick: false,
            allowEscapeKey: false,
            showConfirmButton: false,
          });
          const { error } = await supabase.from('libelle').update(payload).eq('id', numericId);
          Swal.close();
          if (error) {
            Swal.fire('Erreur', error.message || 'Mise à jour libellé impossible.', 'error');
            return false;
          }
          return true;
        }}
        onToggleQuotationDetailVat={(index) => {
          if (previewIsExonerationRegime) return;
          setPreviewQuotationDetails((prev) =>
            prev.map((item, i) => (i === index ? recomputeQuotationRow({ ...item, hasVat: !item.hasVat }) : item))
          );
        }}
        onOpenAddLibellesModal={() => void openAddLibelleSelector()}
        showAddLibellesModal={showAddLibelleModal}
        onCloseAddLibellesModal={() => {
          setShowAddLibelleModal(false);
          setSelectedAddLibelleIds([]);
        }}
        addLibelleOptions={availableAddLibelleOptions}
        allCategoryOptions={previewAllCategoryOptions}
        addLibelleSelectedIds={selectedAddLibelleIds}
        onToggleAddLibelleSelection={(id) =>
          setSelectedAddLibelleIds((prev) =>
            prev.some((value) => String(value) === String(id))
              ? prev.filter((value) => String(value) !== String(id))
              : [...prev, id]
          )
        }
        onConfirmAddLibelles={(selectedRows) => {
          const selectedMap = new Map(selectedRows.map((row) => [String(row.id ?? ''), row]));
          const nextOptions = availableAddLibelleOptions.map((row) => {
            const key = String(row.id ?? '');
            return selectedMap.get(key) || row;
          });
          setAvailableAddLibelleOptions((prev) =>
            prev.map((row) => {
              const key = String(row.id ?? '');
              return selectedMap.get(key) || row;
            })
          );
          confirmAddSelectedLibelles(nextOptions);
        }}
        loadingAddLibelles={loadingAddLibelleOptions}
        uomOptions={previewUomOptions}
        onCreateLibelle={createPreviewLibelle}
        onRequestAddUom={requestAddUomFromPreview}
        onRequestAddCategory={requestAddCategoryFromPreview}
        onRequestAddTerminal={requestAddTerminalFromPreview}
      />

      {showCbmModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          {(() => {
            const isMaritimeMode = normalizeHeaderKey(String(previewRow?.['mode de transport'] || '')).includes('maritime');
            return (
          <div className="w-full max-w-5xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-900">Calcul CBM</h3>
              <button type="button" onClick={() => setShowCbmModal(false)} className="rounded p-1 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[260px_auto] md:items-end">
                <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">UOM *</span>
                <select
                  value={cbmForm.uom}
                  onChange={(e) => setCbmForm((prev) => ({ ...prev, uom: e.target.value }))}
                  className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                  disabled={loadingUomOptions}
                >
                  <option value="">Selectionner UOM</option>
                  {cbmUomOptions.map((uom) => (
                    <option key={uom.id} value={uom.uom}>{uom.uom}{uom.symbole ? ` (${uom.symbole})` : ''}</option>
                  ))}
                </select>
                </label>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCbmRows((prev) => [...prev, { length: '', width: '', height: '', colis: '1', poidsBrut: '', containerSize: '', containerType: '' }])}
                    className="rounded border border-indigo-300 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                  >
                    Ajouter colis
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded border border-slate-200">
                <table className="min-w-full text-xs">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="px-2 py-2 text-left">L</th>
                      <th className="px-2 py-2 text-left">l</th>
                      <th className="px-2 py-2 text-left">H</th>
                      <th className="px-2 py-2 text-left">Nbr colis</th>
                      <th className="px-2 py-2 text-left">Poids brut</th>
                      {isMaritimeMode && <th className="px-2 py-2 text-left">Taille conteneur</th>}
                      {isMaritimeMode && <th className="px-2 py-2 text-left">Type conteneur</th>}
                      <th className="px-2 py-2 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cbmRows.map((row, index) => (
                      <tr key={`cbm-row-${index}`} className="border-t">
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="any"
                            value={row.length}
                            onChange={(e) =>
                              setCbmRows((prev) => prev.map((item, i) => (i === index ? { ...item, length: e.target.value } : item)))
                            }
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="any"
                            value={row.width}
                            onChange={(e) =>
                              setCbmRows((prev) => prev.map((item, i) => (i === index ? { ...item, width: e.target.value } : item)))
                            }
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="any"
                            value={row.height}
                            onChange={(e) =>
                              setCbmRows((prev) => prev.map((item, i) => (i === index ? { ...item, height: e.target.value } : item)))
                            }
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={1}
                            value={row.colis}
                            onChange={(e) =>
                              setCbmRows((prev) => prev.map((item, i) => (i === index ? { ...item, colis: e.target.value } : item)))
                            }
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="any"
                            value={row.poidsBrut}
                            onChange={(e) =>
                              setCbmRows((prev) => prev.map((item, i) => (i === index ? { ...item, poidsBrut: e.target.value } : item)))
                            }
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        {isMaritimeMode && (
                          <td className="px-2 py-1.5">
                            <select
                              value={row.containerSize || ''}
                              onChange={(e) =>
                                setCbmRows((prev) =>
                                  prev.map((item, i) => (
                                    i === index
                                      ? { ...item, containerSize: e.target.value === '20' || e.target.value === '40' ? e.target.value : '' }
                                      : item
                                  ))
                                )
                              }
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            >
                              <option value="">Selectionner</option>
                              <option value="20">20</option>
                              <option value="40">40</option>
                            </select>
                          </td>
                        )}
                        {isMaritimeMode && (
                          <td className="px-2 py-1.5">
                            <select
                              value={row.containerType || ''}
                              onChange={(e) =>
                                setCbmRows((prev) =>
                                  prev.map((item, i) => (
                                    i === index
                                      ? {
                                          ...item,
                                          containerType:
                                            e.target.value === 'Dry' ||
                                            e.target.value === 'Reefer' ||
                                            e.target.value === 'FlatRack' ||
                                            e.target.value === 'HighCube'
                                              ? e.target.value
                                              : '',
                                        }
                                      : item
                                  ))
                                )
                              }
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                              disabled={loadingUomOptions && cbmContainerTypeOptions.length === 0}
                            >
                              <option value="">Selectionner</option>
                              {(cbmContainerTypeOptions.length > 0
                                ? cbmContainerTypeOptions
                                : ['Dry', 'Reefer', 'FlatRack', 'HighCube']
                              ).map((containerType) => (
                                <option key={containerType} value={containerType}>
                                  {containerType}
                                </option>
                              ))}
                            </select>
                          </td>
                        )}
                        <td className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => setCbmRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)))}
                            className="rounded border border-rose-300 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Retirer
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                {(() => {
                  const validRows = cbmRows
                    .map((row) => ({
                      l: Number(String(row.length || '').replace(',', '.')),
                      w: Number(String(row.width || '').replace(',', '.')),
                      h: Number(String(row.height || '').replace(',', '.')),
                      colis: Number(String(row.colis || '').replace(',', '.')),
                      poidsBrut: Number(String(row.poidsBrut || '').replace(',', '.')),
                      containerSize: row.containerSize === '20' || row.containerSize === '40' ? row.containerSize : '',
                    }))
                    .filter((row) => Number.isFinite(row.l) && Number.isFinite(row.w) && Number.isFinite(row.h) && Number.isFinite(row.colis) && row.colis > 0);
                  const totalVolume = validRows.reduce(
                    (acc, row) => acc + (toMeters(row.l, cbmForm.uom) * toMeters(row.w, cbmForm.uom) * toMeters(row.h, cbmForm.uom) * row.colis),
                    0
                  );
                  const totalPoidsBrut = validRows.reduce((acc, row) => acc + (Number.isFinite(row.poidsBrut) ? row.poidsBrut : 0), 0);
                  const totalPoidsNet = totalVolume * 167;
                  const conteneur20 = isMaritimeMode
                    ? validRows.reduce((acc, row) => acc + (row.containerSize === '20' ? row.colis : 0), 0)
                    : 0;
                  const conteneur40 = isMaritimeMode
                    ? validRows.reduce((acc, row) => acc + (row.containerSize === '40' ? row.colis : 0), 0)
                    : 0;
                  const totalConteneurs = conteneur20 + conteneur40;
                  return (
                    <div className="flex flex-wrap items-center gap-4">
                      <span><strong>Volume total:</strong> {Number(totalVolume.toFixed(4))}</span>
                      <span><strong>Poids brut total:</strong> {Number(totalPoidsBrut.toFixed(4))}</span>
                      <span><strong>Poids net total:</strong> {Number(totalPoidsNet.toFixed(4))}</span>
                      {isMaritimeMode && <span><strong>Conteneurs 20:</strong> {Number(conteneur20.toFixed(2))}</span>}
                      {isMaritimeMode && <span><strong>Conteneurs 40:</strong> {Number(conteneur40.toFixed(2))}</span>}
                      {isMaritimeMode && <span><strong>Total conteneurs:</strong> {Number(totalConteneurs.toFixed(2))}</span>}
                    </div>
                  );
                })()}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t px-4 py-3">
              <button type="button" onClick={() => setShowCbmModal(false)} className="rounded border border-slate-300 px-3 py-2 text-xs">
                Annuler
              </button>
              <button type="button" onClick={applyCbmToHeaders} className="rounded bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                Calculer et appliquer
              </button>
            </div>
          </div>
            );
          })()}
        </div>
      )}

      {showSubmitValidationPanel && (
        <div className="fixed inset-0 z-[82]">
          <style>{`@keyframes cotationSlideInRight { from { transform: translateX(100%); opacity: 0.6; } to { transform: translateX(0); opacity: 1; } } @keyframes cotationSlideOutRight { from { transform: translateX(0); opacity: 1; } to { transform: translateX(100%); opacity: 0.6; } }`}</style>
          <div className="absolute inset-0 bg-black/55" onClick={closeSubmitValidationPanel} />
          <aside
            className="absolute right-0 top-0 h-full w-full max-w-md border-l border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
            style={{ animation: `${closingSubmitValidationPanel ? 'cotationSlideOutRight' : 'cotationSlideInRight'} 220ms ease-out` }}
          >
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
                <h3 className="text-sm font-semibold">Sélection des validateurs</h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void openSubmitValidationPanel()}
                    disabled={loadingValidationAgents || submittingWithValidation}
                    className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                    title="Actualiser la liste"
                  >
                    <RefreshCw size={15} className={loadingValidationAgents ? 'animate-spin' : ''} />
                  </button>
                  <button
                    type="button"
                    onClick={closeSubmitValidationPanel}
                    className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {loadingValidationAgents ? (
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <RefreshCw size={12} className="animate-spin" />
                    Chargement des validateurs...
                  </div>
                ) : (
                  <>
                    <div className="rounded border border-slate-700 bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setCollapsedValidationLevels((prev) => ({ ...prev, lvl1: !prev.lvl1 }))}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold"
                      >
                        <span>Niveau 1</span>
                        <ChevronDown size={14} className={collapsedValidationLevels.lvl1 ? '-rotate-90' : ''} />
                      </button>
                      {!collapsedValidationLevels.lvl1 && (
                        <div className="space-y-1 border-t border-slate-700 p-2">
                          {commercialValidators.length === 0 ? (
                            <p className="px-1 py-2 text-xs text-slate-400">Aucun validateur niveau 1 trouvé.</p>
                          ) : (
                            commercialValidators.map((agentOption) => (
                              <label key={`lvl1-${agentOption.id}`} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-slate-700/70">
                                <input
                                  type="radio"
                                  name="validation-lvl1"
                                  checked={selectedCommercialValidatorId === agentOption.id}
                                  onChange={() => setSelectedCommercialValidatorId(agentOption.id)}
                                />
                                <span className="font-medium text-slate-100">{agentOption.name}</span>
                                <span className="text-slate-400">({agentOption.email})</span>
                              </label>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div className="rounded border border-slate-700 bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setCollapsedValidationLevels((prev) => ({ ...prev, lvl2: !prev.lvl2 }))}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold"
                      >
                        <span>Niveau 2</span>
                        <ChevronDown size={14} className={collapsedValidationLevels.lvl2 ? '-rotate-90' : ''} />
                      </button>
                      {!collapsedValidationLevels.lvl2 && (
                        <div className="space-y-1 border-t border-slate-700 p-2">
                          {dgValidators.length === 0 ? (
                            <p className="px-1 py-2 text-xs text-slate-400">Aucun validateur niveau 2 trouvé.</p>
                          ) : (
                            dgValidators.map((agentOption) => (
                              <label key={`lvl2-${agentOption.id}`} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-slate-700/70">
                                <input
                                  type="radio"
                                  name="validation-lvl2"
                                  checked={selectedDgValidatorId === agentOption.id}
                                  onChange={() => setSelectedDgValidatorId(agentOption.id)}
                                />
                                <span className="font-medium text-slate-100">{agentOption.name}</span>
                                <span className="text-slate-400">({agentOption.email})</span>
                              </label>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}
                <label className="mt-2 flex items-center gap-2 rounded border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={sendEmailNotifications}
                    onChange={(e) => setSendEmailNotifications(e.target.checked)}
                  />
                  Envoyer notification email
                </label>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-700 px-4 py-3">
                <button
                  type="button"
                  onClick={closeSubmitValidationPanel}
                  disabled={submittingWithValidation}
                  className="rounded border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => void submitPreviewWithValidation()}
                  disabled={submittingWithValidation || loadingValidationAgents}
                  className="rounded bg-gradient-to-r from-indigo-500 to-blue-600 px-3 py-2 text-xs font-semibold text-white hover:from-indigo-400 hover:to-blue-500 disabled:opacity-60"
                >
                  {submittingWithValidation ? 'Soumission...' : 'Soumettre'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {showRejectValidationPanel && (
        <div className="fixed inset-0 z-[83]">
          <style>{`@keyframes cotationSlideInRight { from { transform: translateX(100%); opacity: 0.6; } to { transform: translateX(0); opacity: 1; } } @keyframes cotationSlideOutRight { from { transform: translateX(0); opacity: 1; } to { transform: translateX(100%); opacity: 0.6; } }`}</style>
          <div className="absolute inset-0 bg-black/55" onClick={closeRejectValidationPanel} />
          <aside
            className="absolute right-0 top-0 h-full w-full max-w-md border-l border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
            style={{ animation: `${closingRejectValidationPanel ? 'cotationSlideOutRight' : 'cotationSlideInRight'} 220ms ease-out` }}
          >
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
                <h3 className="text-sm font-semibold">{rejectSidebarMode === 'history' ? 'Historique des rejets' : 'Rejet cotation'}</h3>
                <button
                  type="button"
                  onClick={closeRejectValidationPanel}
                  className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="flex-1 p-4">
                {rejectSidebarMode === 'new' && canCreateNewReject ? (
                  <>
                    <label className="mb-2 block text-xs font-semibold text-slate-300">Raison du rejet</label>
                    <textarea
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      rows={8}
                      placeholder="Saisir la raison..."
                      className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
                    />
                    <label className="mt-3 flex items-center gap-2 rounded border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200">
                      <input
                        type="checkbox"
                        checked={sendEmailNotifications}
                        onChange={(e) => setSendEmailNotifications(e.target.checked)}
                      />
                      Envoyer notification email
                    </label>
                  </>
                ) : (
                  <div className="space-y-2">
                    {parseRejectionHistory(previewRow?.rejet).length === 0 ? (
                      <div className="text-xs text-slate-400">Aucun rejet enregistré.</div>
                    ) : (
                      parseRejectionHistory(previewRow?.rejet)
                        .slice()
                        .reverse()
                        .map((entry, index) => (
                          <div key={`${entry.rejected_at}-${index}`} className="rounded border border-slate-700 bg-slate-800 p-3">
                            <div className="mb-1 text-[11px] text-slate-300">
                              {new Date(entry.rejected_at).toLocaleString('fr-FR')} - {entry.validator_name || entry.validator_email || 'N/A'}
                            </div>
                            <div className="text-xs text-slate-100">{entry.reason}</div>
                          </div>
                        ))
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-700 px-4 py-3">
                <button
                  type="button"
                  onClick={closeRejectValidationPanel}
                  disabled={submittingReject}
                  className="rounded border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => void submitPreviewRejection()}
                  disabled={submittingReject || rejectSidebarMode === 'history' || !canCreateNewReject}
                  className="rounded bg-gradient-to-r from-rose-600 to-red-500 px-3 py-2 text-xs font-semibold text-white hover:from-rose-500 hover:to-red-400 disabled:opacity-60"
                >
                  {submittingReject ? 'Rejet...' : 'Rejeter'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {modalMode && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="w-full max-w-4xl bg-white rounded-xl max-h-[90vh] flex flex-col">
            <div className="px-4 py-3 border-b border-gray-200 bg-gradient-to-r from-slate-100 to-slate-50 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                <span>{modalMode === 'create' ? 'Nouvelle cotation' : 'Modifier cotation'}</span>
                <span className="inline-flex items-center rounded-md border border-indigo-300 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                  {nextCode || form.code || '-'}
                </span>
              </h2>
              <button onClick={closeModal} className="p-1 rounded hover:bg-gray-100">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 space-y-5 overflow-y-auto flex-1 text-xs [&_input]:text-xs [&_select]:text-xs [&_textarea]:text-xs">
              <div>
                <h3 className="mb-3 border-b border-rose-900/35 pb-1 text-xs font-semibold text-rose-900">Informations générales</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Field label="Code">
                    <div className="inline-flex w-full items-center rounded-md border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700">
                      {form.code}
                    </div>
                  </Field>
                  <Field label="Client" required>
                    <>
                      <div className="relative">
                        <input
                          className="w-full border rounded px-3 py-2"
                          placeholder="Rechercher client..."
                          value={form.client || ''}
                          onFocus={() => setClientSuggestionsOpen(true)}
                          onBlur={() => {
                            setTimeout(() => setClientSuggestionsOpen(false), 120);
                          }}
                          onChange={(e) => {
                            setForm((prev) => ({ ...prev, client: e.target.value }));
                            setClientSuggestionsOpen(true);
                          }}
                        />
                        {clientSuggestionsOpen && (
                          <div className="absolute z-20 mt-1 max-h-40 w-full overflow-auto rounded-md border border-slate-200 bg-white shadow-lg">
                            {clientOptions
                              .filter((option) =>
                                option.toLowerCase().includes(String(form.client || '').toLowerCase())
                              )
                              .slice(0, 12)
                              .map((option) => (
                                <button
                                  type="button"
                                  key={option}
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => {
                                    setForm((prev) => ({ ...prev, client: option }));
                                    setClientSuggestionsOpen(false);
                                  }}
                                  className="block w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-100"
                                >
                                  {option}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    </>
                  </Field>
                  <Field label="POC">
                    <select
                      className="w-full border rounded px-3 py-2"
                      value={selectedPocId ?? ''}
                      onChange={(e) => setSelectedPocId(e.target.value ? Number(e.target.value) : null)}
                    >
                      <option value="">Non sélectionné</option>
                      {clientPocOptions.map((poc) => (
                        <option key={poc.id} value={poc.id}>{poc.nom_complet}</option>
                      ))}
                    </select>
                  </Field>
                  <label className="block">
                    <span className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
                      <span>Region *</span>
                      {canQuickAdd && (
                        <button
                          type="button"
                          onClick={() => void quickAddOption('regions', 'designation', 'Région')}
                          className="text-[11px] font-semibold text-blue-700 hover:underline"
                        >
                          Ajouter
                        </button>
                      )}
                    </span>
                    <select
                      className="w-full border rounded px-3 py-2"
                      value={form.Region || ''}
                      onChange={(e) => {
                        const nextRegion = e.target.value;
                        const nextAgents = Object.entries(agentOptionsByRegion).find(
                          ([region]) => String(region).trim().toLowerCase() === String(nextRegion).trim().toLowerCase()
                        )?.[1] || [];
                        setForm((prev) => ({
                          ...prev,
                          Region: nextRegion,
                          gestionnaire_cotation: nextAgents.includes(String(prev.gestionnaire_cotation || ''))
                            ? String(prev.gestionnaire_cotation || '')
                            : (nextAgents[0] || ''),
                        }));
                      }}
                    >
                      <option value="">Non sélectionné</option>
                      {regionOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
                      <span>Services *</span>
                      {canQuickAdd && (
                        <button
                          type="button"
                          onClick={() => void quickAddOption('services', 'name', 'Service')}
                          className="text-[11px] font-semibold text-blue-700 hover:underline"
                        >
                          Ajouter
                        </button>
                      )}
                    </span>
                    <select className="w-full border rounded px-3 py-2" value={form.service_vendu || ''} onChange={(e) => setForm((prev) => ({ ...prev, service_vendu: e.target.value }))}>
                      <option value="">Non sélectionné</option>
                      {serviceOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                  <Field label="Gestionnaire" required>
                    <select className="w-full border rounded px-3 py-2" value={form.gestionnaire_cotation || ''} onChange={(e) => setForm((prev) => ({ ...prev, gestionnaire_cotation: e.target.value }))}>
                      <option value="">Non sélectionné</option>
                      {filteredAgentOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </Field>
                  <Field label="Référence email">
                    <input className="w-full border rounded px-3 py-2" value={form['Réference mail'] || ''} onChange={(e) => setForm((prev) => ({ ...prev, 'Réference mail': e.target.value }))} />
                  </Field>
                  <div className="md:col-span-3">
                    <Field label="Scope">
                      <input className="w-full border rounded px-3 py-2" value={form.Scope || ''} onChange={(e) => setForm((prev) => ({ ...prev, Scope: e.target.value }))} />
                    </Field>
                  </div>
                </div>
              </div>

              {!editInfoOnlyMode && (
              <div>
                <h3 className="mb-3 border-b border-rose-900/35 pb-1 text-xs font-semibold text-rose-900">Catégorisation de la cotation</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <Field label="Nature" required>
                    <input
                      className="w-full border rounded px-3 py-2"
                      placeholder="Saisir nature"
                      value={form.nature || ''}
                      onChange={(e) => setForm((prev) => ({ ...prev, nature: e.target.value }))}
                    />
                  </Field>
                  <label className="block">
                    <span className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
                      <span>Catégorie Nature *</span>
                      {canQuickAdd && (
                        <button
                          type="button"
                          onClick={() => void quickAddOption('categorie_nature', 'nature', 'Catégorie nature')}
                          className="text-[11px] font-semibold text-blue-700 hover:underline"
                        >
                          Ajouter
                        </button>
                      )}
                    </span>
                    <select className="w-full border rounded px-3 py-2" value={form.categorie_nature || ''} onChange={(e) => setForm((prev) => ({ ...prev, categorie_nature: e.target.value }))}>
                      <option value="">Non sélectionné</option>
                      {natureOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                  <Field label="Mode de transport" required>
                    <select className="w-full border rounded px-3 py-2" value={form['mode de transport'] || ''} onChange={(e) => setForm((prev) => ({ ...prev, 'mode de transport': e.target.value }))}>
                      <option value="">Non sélectionné</option>
                      <option value="Aérien">Aérien</option>
                      <option value="Maritime">Maritime</option>
                      <option value="Routier">Routier</option>
                    </select>
                  </Field>
                  <Field label="Mouvement" required>
                    <select className="w-full border rounded px-3 py-2" value={form.mouvement || ''} onChange={(e) => setForm((prev) => ({ ...prev, mouvement: e.target.value }))}>
                      <option value="">Non sélectionné</option>
                      <option value="Import">Import</option>
                      <option value="Export">Export</option>
                      <option value="Domestique">Domestique</option>
                    </select>
                  </Field>
                </div>
              </div>
              )}

              {!editInfoOnlyMode && (
              <div>
                <h3 className="mb-3 border-b border-rose-900/35 pb-1 text-xs font-semibold text-rose-900">Délais et langue</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <Field label="Date réception" required>
                    <input type="datetime-local" className="w-full border rounded px-3 py-2" value={form.date_reception || ''} onChange={(e) => setForm((prev) => ({ ...prev, date_reception: e.target.value }))} />
                  </Field>
                  <Field label="Deadline" required>
                    <input type="date" className="w-full border rounded px-3 py-2" value={form.Deadline || ''} onChange={(e) => setForm((prev) => ({ ...prev, Deadline: e.target.value }))} />
                  </Field>
                  <Field label="Validité (entier)" required>
                    <input type="number" step={1} min={1} className="w-full border rounded px-3 py-2" value={form.validité || ''} onChange={(e) => setForm((prev) => ({ ...prev, validité: e.target.value }))} />
                  </Field>
                  <Field label="Langue" required>
                    <select className="w-full border rounded px-3 py-2" value={form.Langue || ''} onChange={(e) => setForm((prev) => ({ ...prev, Langue: e.target.value }))}>
                      <option value="">Non sélectionné</option>
                      <option value="Français">Français</option>
                      <option value="Anglais">Anglais</option>
                    </select>
                  </Field>
                </div>
              </div>
              )}

              {!editInfoOnlyMode && (
              <div>
                <h3 className="mb-3 border-b border-rose-900/35 pb-1 text-xs font-semibold text-rose-900">Documents joints</h3>
                <div
                  className={`rounded-xl border-2 border-dashed p-3 transition-colors ${
                    isDragOverFiles ? 'border-indigo-400 bg-indigo-50' : 'border-slate-300 bg-slate-50'
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOverFiles(true);
                  }}
                  onDragLeave={() => setIsDragOverFiles(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOverFiles(false);
                    const incoming = Array.from(e.dataTransfer.files || []);
                    const filtered = incoming.filter((file) => /\.(pdf|xls|xlsx|csv|png|jpg|jpeg|gif|webp|bmp|svg)$/i.test(file.name));
                    mergeFiles(filtered);
                  }}
                >
                  <div className="mb-2 text-xs text-slate-600">
                    Glisser-déposer des fichiers ici, ou cliquer sur Ajouter
                  </div>
                  <div className="flex items-start gap-4 overflow-x-auto pb-1">
                    <label className="flex min-w-[88px] cursor-pointer flex-col items-center">
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.gif,.webp,.bmp,.svg"
                        onChange={(e) => {
                          const incoming = Array.from(e.target.files || []);
                          mergeFiles(incoming);
                          e.currentTarget.value = '';
                        }}
                        className="hidden"
                      />
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-indigo-400 bg-indigo-50 text-indigo-600 text-2xl leading-none">+</span>
                      <span className="mt-1 max-w-[90px] truncate rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">Ajouter</span>
                    </label>
                  {parseStoredFiles(form.hasfile).map((storedPath) => {
                    const displayName = getFileDisplayName(storedPath);
                    return (
                      <div key={storedPath} className="relative flex min-w-[88px] flex-col items-center">
                        <button
                          type="button"
                          onClick={() => {
                            const next = parseStoredFiles(form.hasfile).filter((path) => path !== storedPath);
                            setForm((prev) => ({ ...prev, hasfile: JSON.stringify(next) }));
                          }}
                          className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold leading-none text-white"
                          title="Retirer ce fichier"
                        >
                          —
                        </button>
                        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 bg-white">
                          <FileKindIcon fileName={displayName} />
                        </span>
                        <span className="mt-1 max-w-[90px] truncate rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{displayName}</span>
                      </div>
                    );
                  })}
                  {selectedFiles.map((file) => (
                    <div key={`${file.name}-${file.size}-${file.lastModified}`} className="relative flex min-w-[88px] flex-col items-center">
                      <button
                        type="button"
                        onClick={() => {
                          const keyToRemove = `${file.name}-${file.size}-${file.lastModified}`;
                          setSelectedFiles((prev) =>
                            prev.filter((item) => `${item.name}-${item.size}-${item.lastModified}` !== keyToRemove)
                          );
                        }}
                        className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold leading-none text-white"
                        title="Retirer ce fichier"
                      >
                        —
                      </button>
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-blue-200 bg-blue-50">
                        <FileKindIcon fileName={file.name} />
                      </span>
                      <span className="mt-1 max-w-[90px] truncate rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{file.name}</span>
                    </div>
                  ))}
                </div>
                </div>
              </div>
              )}

              {/* Champs masqués volontairement: validation_commercial, validation_operation, validation_dg */}
            </div>
            <div className="px-4 py-3 border-t border-gray-200 flex justify-end gap-2">
              <button onClick={closeModal} className="px-4 py-2 border rounded-lg text-xs">Annuler</button>
              <button onClick={saveRow} disabled={saving} className="px-4 py-2 rounded-lg text-xs text-white bg-gradient-to-r from-indigo-500 to-blue-600">
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}
      {showQuickUomModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-lg font-semibold text-slate-900">Ajouter UOM</h3>
              <button type="button" onClick={() => closeQuickUomModal(null)} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="space-y-3 p-4">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">UOM *</span>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={quickUomInput}
                  onChange={(e) => setQuickUomInput(e.target.value)}
                  placeholder="Saisir UOM..."
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t px-4 py-3">
              <button type="button" onClick={() => closeQuickUomModal(null)} className="rounded border px-4 py-2 text-xs">Annuler</button>
              <button type="button" onClick={() => void saveQuickUomFromModal()} className="rounded bg-gradient-to-r from-indigo-500 to-blue-600 px-4 py-2 text-xs text-white">Ajouter</button>
            </div>
          </div>
        </div>
      )}
      {showQuickCategoryModal && (
        <div className="fixed inset-0 z-[91] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-4xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-lg font-semibold text-slate-900">Categorie libelle</h3>
              <button type="button" onClick={() => closeQuickCategoryModal(null)} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="space-y-3 p-4">
              <input
                className="w-full rounded border px-3 py-2"
                placeholder="Rechercher categorie..."
                value={quickCategorySearch}
                onChange={(e) => setQuickCategorySearch(e.target.value)}
              />
              <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_170px_110px]">
                <input className="rounded border px-3 py-2" placeholder="Nom categorie (obligatoire)..." value={quickCategoryFr} onChange={(e) => setQuickCategoryFr(e.target.value)} />
                <input className="rounded border px-3 py-2" placeholder="Nom categorie ENG..." value={quickCategoryEng} onChange={(e) => setQuickCategoryEng(e.target.value)} />
                <select className="rounded border px-3 py-2" value={quickCategoryType} onChange={(e) => setQuickCategoryType(e.target.value as 'Débours' | 'Prestation')}>
                  <option value="Débours">Débours</option>
                  <option value="Prestation">Prestation</option>
                </select>
                <button type="button" onClick={() => void saveQuickCategoryFromModal()} className="rounded bg-gradient-to-r from-indigo-500 to-blue-600 px-3 py-2 text-xs text-white">
                  {editingQuickCategoryId ? 'Modifier' : 'Ajouter'}
                </button>
              </div>
              <div className="max-h-64 overflow-auto rounded border">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="px-3 py-2 text-left">ID</th>
                      <th className="px-3 py-2 text-left">Categorie</th>
                      <th className="px-3 py-2 text-left">Categorie ENG</th>
                      <th className="px-3 py-2 text-left">Type</th>
                      <th className="px-3 py-2 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quickCategoryRows
                      .filter((row) => {
                        const q = quickCategorySearch.trim().toLowerCase();
                        if (!q) return true;
                        return `${row.categorie} ${row.categorie_eng || ''} ${row.type || ''}`.toLowerCase().includes(q);
                      })
                      .map((row) => (
                        <tr key={row.id} className="border-t">
                          <td className="px-3 py-2">{row.id}</td>
                          <td className="px-3 py-2">{row.categorie}</td>
                          <td className="px-3 py-2">{row.categorie_eng || '-'}</td>
                          <td className="px-3 py-2">{row.type || '-'}</td>
                          <td className="px-3 py-2">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingQuickCategoryId(row.id);
                                  setQuickCategoryFr(row.categorie);
                                  setQuickCategoryEng(row.categorie_eng || '');
                                  setQuickCategoryType((row.type as 'Débours' | 'Prestation') || 'Débours');
                                }}
                                className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700"
                              >
                                Modifier
                              </button>
                              <button type="button" onClick={() => void deleteQuickCategoryFromModal(row.id)} className="rounded border border-rose-300 px-2 py-1 text-xs text-rose-700">Supprimer</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
      {showQuickTerminalModal && (
        <div className="fixed inset-0 z-[92] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-lg font-semibold text-slate-900">Nouveau - Terminaux</h3>
              <button type="button" onClick={() => closeQuickTerminalModal(null)} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Designation *</span>
                <input className="w-full rounded border px-3 py-2" value={quickTerminalForm.designation} onChange={(e) => setQuickTerminalForm((prev) => ({ ...prev, designation: e.target.value }))} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Mode transport</span>
                <select className="w-full rounded border px-3 py-2" value={quickTerminalForm.mode_transport} onChange={(e) => setQuickTerminalForm((prev) => ({ ...prev, mode_transport: e.target.value }))}>
                  <option value="">Selectionner mode transport</option>
                  <option value="Aérien">Aérien</option>
                  <option value="Maritime">Maritime</option>
                  <option value="Routier">Routier</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Point d'entree</span>
                <select className="w-full rounded border px-3 py-2" value={quickTerminalForm.point_entree} onChange={(e) => setQuickTerminalForm((prev) => ({ ...prev, point_entree: e.target.value }))}>
                  <option value="">Selectionner point d'entree</option>
                  {quickPointEntreeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Region</span>
                <select className="w-full rounded border px-3 py-2" value={quickTerminalForm.region} onChange={(e) => setQuickTerminalForm((prev) => ({ ...prev, region: e.target.value }))}>
                  <option value="">Selectionner region</option>
                  {quickRegionOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t px-4 py-3">
              <button type="button" onClick={() => closeQuickTerminalModal(null)} className="rounded border px-4 py-2 text-xs">Annuler</button>
              <button type="button" onClick={() => void saveQuickTerminalFromModal()} className="rounded bg-gradient-to-r from-indigo-500 to-blue-600 px-4 py-2 text-xs text-white">Enregistrer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

