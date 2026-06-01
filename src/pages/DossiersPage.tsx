import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Ban, Copy, ExternalLink, Eye, FolderOpen, MoreVertical, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import { defaultPrededouanement } from '../data/suiviDouaneFields';
import OpenDossier2Modal, { type OpenDossier2Meta } from '../components/OpenDossier2Modal';
import type { DossierDocumentationItem } from '../components/DossierChecklistPanel';
import NouveauDossierPage, { type ServiceRow } from './NouveauDossierPage';
import type { OpenDossierAirCargoRow, OpenDossierContainerRow } from '../data/openDossier2FormFields';
import Swal from 'sweetalert2';
import { supabase } from '../services/supabase';
import GrilleFacturationModal from '../components/GrilleFacturationModal';
import CotationPreviewModal from '../components/CotationPreviewModal';
import DossierPreviewModal from '../components/DossierPreviewModal';
import { DossierTabBar, DossierTabButton } from '../components/DossierTabs';
import { useAuth } from '../contexts/AuthContext';
import { usePermission } from '../hooks/usePermission';

type Props = {
  activeMenu?: string;
  menuTitle?: string;
  onMenuChange?: (menu: string) => void;
};

type SourceType = 'cotation' | 'ao';

type ReferenceOption = {
  id: string;
  code: string;
  sourceType: SourceType;
  payload: Record<string, unknown>;
};

const statusBadge = (label: string, tone: 'neutral' | 'warning' | 'danger' = 'neutral') => {
  const toneClass =
    tone === 'warning'
      ? 'bg-amber-100 text-amber-700 border-amber-200'
      : tone === 'danger'
        ? 'bg-rose-100 text-rose-700 border-rose-200'
        : 'bg-slate-100 text-slate-600 border-slate-200';
  return <span className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] ${toneClass}`}>{label}</span>;
};

const parseClientNameFromCotation = (value: unknown) => {
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const fromObject =
      String(obj.client_name || obj.clientName || obj.nom || obj.name || obj.Client || '').trim();
    if (fromObject) return fromObject;
  }
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === 'string') return parsed.trim();
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const fromJson =
        String(obj.client_name || obj.clientName || obj.nom || obj.name || obj.Client || '').trim();
      return fromJson || raw;
    }
    return raw;
  } catch {
    const unquoted = raw.replace(/^"+|"+$/g, '').trim();
    if (unquoted) return unquoted;
    return raw;
  }
};

const normalizeTextKey = (value: unknown) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const parseJsonArray = (value: unknown): Array<Record<string, unknown>> => {
  const raw = String(value || '').trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      if (entry && typeof entry === 'object' && Array.isArray((entry as { items?: unknown[] }).items)) {
        return (entry as { items: Array<Record<string, unknown>> }).items;
      }
      return [entry as Record<string, unknown>];
    });
  } catch {
    return [];
  }
};

type FinancialSheetRow = {
  id: number;
  code: string | null;
  type_source?: string | null;
  reference_source: string | null;
  client: string | null;
  debours: unknown;
  prestations: unknown;
  created_at: string | null;
  service_vendu: string | null;
  gestionnaire_dossier: string | null;
  validation_commercial: string | null;
  validation_operation: string | null;
  validation_finances: string | null;
  validation_dg: string | null;
  statut?: string | null;
  Rejet?: string | null;
  hasfile?: unknown;
  region?: string | null;
  [key: string]: unknown;
};

type RejectionHistoryEntry = {
  rejected_at: string;
  validator_email: string;
  validator_name: string;
  reason: string;
};

const parseStoredFilePaths = (value: unknown) => {
  if (!value) return [] as string[];
  if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean);
  const raw = String(value || '').trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((item) => String(item || '').trim()).filter(Boolean) : [];
  } catch {
    return raw.split(',').map((item) => item.trim()).filter(Boolean);
  }
};

const toFieldLabel = (key: string) =>
  String(key || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

const toFieldValue = (value: unknown) => {
  if (value == null) return '-';
  if (typeof value === 'string') return value.trim() || '-';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const tryFormatJson = (value: unknown) => {
  if (value == null) return null;
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return null;
    }
  }
  const raw = String(value || '').trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return null;
  }
};

const formatDateTimeFr = (value: unknown) => {
  const raw = String(value || '').trim();
  if (!raw) return '-';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  const hh = String(parsed.getHours()).padStart(2, '0');
  const min = String(parsed.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
};

const parseValidationDisplay = (value: unknown) => {
  if (!value) return '-';
  let nom = '';
  let email = '';
  let dateTime: unknown = null;
  if (typeof value === 'object' && value !== null) {
    nom = String((value as { nom?: unknown }).nom || '').trim();
    email = String((value as { email?: unknown }).email || '').trim();
    dateTime = (value as { validated_at?: unknown; date?: unknown; datetime?: unknown }).validated_at
      || (value as { date?: unknown }).date
      || (value as { datetime?: unknown }).datetime;
  } else {
    const raw = String(value).trim();
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        nom = String((parsed as { nom?: unknown }).nom || '').trim();
        email = String((parsed as { email?: unknown }).email || '').trim();
        dateTime = (parsed as { validated_at?: unknown; date?: unknown; datetime?: unknown }).validated_at
          || (parsed as { date?: unknown }).date
          || (parsed as { datetime?: unknown }).datetime;
      } else {
        email = raw;
      }
    } catch {
      email = raw;
    }
  }
  const formattedDate = dateTime ? formatDateTimeFr(dateTime) : '';
  const who = [nom, email].filter(Boolean).join(' · ');
  if (who && formattedDate && formattedDate !== '-') return `${who} | ${formattedDate}`;
  return who || formattedDate || '-';
};

const hasValidationData = (value: unknown) => {
  if (value == null) return false;
  const raw = String(value).trim().toLowerCase();
  return Boolean(raw) && raw !== 'null' && raw !== 'undefined';
};

type ValidationRecord = { nom: string; email: string; validated_at: unknown };

const parseValidationRecord = (value: unknown): ValidationRecord | null => {
  if (!hasValidationData(value)) return null;
  let nom = '';
  let email = '';
  let validated_at: unknown = null;
  if (typeof value === 'object' && value !== null) {
    nom = String((value as { nom?: unknown }).nom || '').trim();
    email = String((value as { email?: unknown }).email || '').trim().toLowerCase();
    validated_at =
      (value as { validated_at?: unknown }).validated_at
      ?? (value as { date?: unknown }).date
      ?? (value as { datetime?: unknown }).datetime;
    return { nom, email, validated_at };
  }
  const raw = String(value).trim();
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object') {
      nom = String(parsed.nom || '').trim();
      email = String(parsed.email || '').trim().toLowerCase();
      validated_at = parsed.validated_at ?? parsed.date ?? parsed.datetime ?? null;
      return { nom, email, validated_at };
    }
  } catch {
    /* legacy: chaîne seule */
  }
  const key = raw.toLowerCase();
  if (key) return { nom: '', email: key, validated_at: null };
  return null;
};

const parseRejectionHistory = (raw: unknown): RejectionHistoryEntry[] => {
  if (!raw) return [];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry: Record<string, unknown>) => ({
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

const validationFooterLabel = (rec: ValidationRecord, nameByEmail: Record<string, string>) => {
  const emailKey = rec.email.trim().toLowerCase();
  const displayName = rec.nom.trim() || (emailKey ? nameByEmail[emailKey] : '') || '—';
  const dt = rec.validated_at ? formatDateTimeFr(rec.validated_at) : '';
  return [displayName, dt].filter(Boolean).join(' · ') || '—';
};

const FINANCIAL_PANEL_VALIDATION_LABELS: Record<string, string> = {
  validation_commercial: 'Validation commercial',
  validation_operation: 'Validation Opération',
  validation_finances: 'Validation Finances',
  validation_dg: 'Validation DG',
};

const formatValidationDetailPanel = (value: unknown, nameByEmail: Record<string, string>) => {
  if (!hasValidationData(value)) {
    return 'Nom : —\nDate : —\nHeure : —';
  }
  const rec = parseValidationRecord(value);
  if (!rec) {
    return 'Nom : —\nDate : —\nHeure : —';
  }
  const emailKey = rec.email.trim().toLowerCase();
  const nom = rec.nom.trim() || (emailKey ? nameByEmail[emailKey] : '') || '—';
  let dateStr = '—';
  let timeStr = '—';
  if (rec.validated_at) {
    const d = new Date(String(rec.validated_at));
    if (!Number.isNaN(d.getTime())) {
      dateStr = d.toLocaleDateString('fr-FR');
      timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
  return `Nom : ${nom}\nDate : ${dateStr}\nHeure : ${timeStr}`;
};

const FINANCIAL_DETAIL_VALIDATION_KEYS = new Set([
  'validation_commercial',
  'validation_operation',
  'validation_finances',
  'validation_dg',
]);

const normalizeRegion = (value: unknown) => {
  const region = String(value || '').trim();
  return region || 'Sans region';
};

const getFinancialStatus = (row: FinancialSheetRow) => {
  const statusKey = normalizeTextKey(row.statut);
  if (statusKey.includes('rejet')) return 'Rejet';
  if (!hasValidationData(row.validation_commercial)) return 'En attente Commercial';
  if (!hasValidationData(row.validation_operation)) return 'En attente Opération';
  if (!hasValidationData(row.validation_finances)) return 'En attente Finances';
  if (!hasValidationData(row.validation_dg)) return 'En attente DG';
  return row.statut ? String(row.statut) : 'Validation complète';
};

const getFinancialStatusFromSignatures = (row: FinancialSheetRow) => {
  if (!hasValidationData(row.validation_commercial)) return 'En attente Commercial';
  if (!hasValidationData(row.validation_operation)) return 'En attente Opération';
  if (!hasValidationData(row.validation_finances)) return 'En attente Finances';
  if (!hasValidationData(row.validation_dg)) return 'En attente DG';
  return 'Validation complète';
};

const parseFinancialLines = (value: unknown): Array<Record<string, unknown>> => {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => {
      if (entry && typeof entry === 'object' && Array.isArray((entry as { items?: unknown[] }).items)) {
        return (entry as { items: Array<Record<string, unknown>> }).items;
      }
      return [entry as Record<string, unknown>];
    });
  }
  if (typeof value === 'object' && value !== null) return [value as Record<string, unknown>];
  return parseJsonArray(value);
};

const getFinancialTotals = (row: FinancialSheetRow) => {
  const lines = [...parseFinancialLines(row.debours), ...parseFinancialLines(row.prestations)];
  const totalDeboursAchat = lines.reduce((sum, item) => sum + Number(item.buy || 0) + Number(item.vatBuy || 0), 0);
  const totalAFacturer = lines.reduce((sum, item) => sum + Number(item.ttc || item.totalHt || 0), 0);
  const marge = totalAFacturer - totalDeboursAchat;
  return { totalDeboursAchat, totalAFacturer, marge };
};

const FinancialFormCapture = () => {
  const [selectedClient, setSelectedClient] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('cotation');
  const [allCotationRows, setAllCotationRows] = useState<Record<string, unknown>[]>([]);
  const [allAoRows, setAllAoRows] = useState<Record<string, unknown>[]>([]);
  const [selectedReferenceCode, setSelectedReferenceCode] = useState('');
  const [referenceQuery, setReferenceQuery] = useState('');
  const [remoteReferences, setRemoteReferences] = useState<ReferenceOption[]>([]);
  const [ffCode, setFfCode] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [gestionnaireDossier, setGestionnaireDossier] = useState('');
  const [agentOptionsByRegion, setAgentOptionsByRegion] = useState<Record<string, string[]>>({});
  const [agentNameByEmail, setAgentNameByEmail] = useState<Record<string, string>>({});
  const [natureValue, setNatureValue] = useState('');
  const [instructionFacturation, setInstructionFacturation] = useState('');
  const [isSavingFf, setIsSavingFf] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');
  const [docPreview, setDocPreview] = useState<{ name: string; url: string } | null>(null);
  const [cotationPreviewUrl, setCotationPreviewUrl] = useState<string | null>(null);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const fmt2 = (value: unknown) => Number(value || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  useEffect(() => {
    const loadInitialData = async () => {
      const [cotationsRes, aoRes, agentsRes] = await Promise.all([
        supabase
          .from('cotation')
          .select('*')
          .order('id', { ascending: false })
          .limit(1200),
        supabase
          .from('AO')
          .select('*')
          .order('ID', { ascending: false })
          .limit(1200),
        supabase
          .from('AGENTS')
          .select('email, Nom, REGION')
          .order('email', { ascending: true }),
      ]);
      setAllCotationRows((cotationsRes.data || []) as Record<string, unknown>[]);
      setAllAoRows((aoRes.data || []) as Record<string, unknown>[]);
      const nextNameMap: Record<string, string> = {};
      const byRegion = ((agentsRes.data || []) as Record<string, unknown>[]).reduce<Record<string, string[]>>((acc, item) => {
        const region = String(item.REGION || '').trim();
        const email = String(item.email || '').trim();
        const name = String(item.Nom || '').trim();
        if (!region || !email) return acc;
        if (!acc[region]) acc[region] = [];
        if (!acc[region].includes(email)) acc[region].push(email);
        nextNameMap[email.toLowerCase()] = name || email;
        return acc;
      }, {});
      setAgentOptionsByRegion(byRegion);
      setAgentNameByEmail(nextNameMap);
    };
    loadInitialData();
  }, []);

  const references = useMemo(() => {
    const clientKey = normalizeTextKey(selectedClient);
    if (!clientKey) return [];
    if (sourceType === 'cotation') {
      return allCotationRows
        .filter((row) => normalizeTextKey(parseClientNameFromCotation(row.client)) === clientKey)
        .map((row) => ({
          id: String(row.id || row.code || ''),
          code: String(row.code || ''),
          sourceType: 'cotation' as const,
          payload: row,
        }))
        .filter((row) => row.code);
    }
    return allAoRows
      .filter((row) => normalizeTextKey(row.Client) === clientKey)
      .map((row) => ({
        id: String(row.ID || row['Numéro'] || ''),
        code: String(row['Numéro'] || ''),
        sourceType: 'ao' as const,
        payload: row,
      }))
      .filter((row) => row.code);
  }, [sourceType, allCotationRows, allAoRows, selectedClient]);

  const clientOptions = useMemo(() => {
    if (sourceType === 'cotation') {
      return Array.from(
        new Set(
          allCotationRows
            .map((row) => parseClientNameFromCotation(row.client))
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b));
    }
    return Array.from(
      new Set(
        allAoRows
          .map((row) => String(row.Client || '').trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [sourceType, allCotationRows, allAoRows]);

  useEffect(() => {
    setSelectedReferenceCode((prev) => (references.some((it) => it.code === prev) ? prev : ''));
  }, [references]);

  const selectedReference = useMemo(
    () => references.find((item) => item.code === selectedReferenceCode) || null,
    [references, selectedReferenceCode]
  );

  const selectedCotationCode = useMemo(() => {
    if (!selectedReference || selectedReference.sourceType !== 'cotation') return '';
    return String(selectedReference.payload.code || '');
  }, [selectedReference]);

  const selectedRegionLabel = useMemo(
    () => String(selectedReference?.payload?.Region || selectedReference?.payload?.region || '').trim(),
    [selectedReference]
  );

  const gestionnaireOptions = useMemo(() => {
    if (!selectedRegionLabel) {
      const allEmails = Object.values(agentOptionsByRegion).flat();
      return Array.from(new Set(allEmails)).sort((a, b) => a.localeCompare(b));
    }
    const normalized = normalizeTextKey(selectedRegionLabel);
    const exact = Object.entries(agentOptionsByRegion).find(
      ([region]) => normalizeTextKey(region) === normalized
    )?.[1] || [];
    return exact;
  }, [agentOptionsByRegion, selectedRegionLabel]);

  useEffect(() => {
    if (!gestionnaireOptions.length) return;
    setGestionnaireDossier((prev) => (gestionnaireOptions.includes(prev) ? prev : gestionnaireOptions[0]));
  }, [gestionnaireOptions]);

  const localDisplayedReferences = useMemo(() => {
    const q = normalizeTextKey(referenceQuery);
    if (!q) return references.slice(0, 80);
    return references.filter((ref) => normalizeTextKey(ref.code).includes(q)).slice(0, 80);
  }, [references, referenceQuery]);

  useEffect(() => {
    const run = async () => {
      const q = referenceQuery.trim();
      const clientKey = normalizeTextKey(selectedClient);
      if (!clientKey) {
        setRemoteReferences([]);
        return;
      }
      if (sourceType === 'cotation') {
        if (!q) {
          const { data } = await supabase
            .from('cotation')
            .select('*')
            .order('id', { ascending: false })
            .limit(80);
          const mapped = (data || []).map((row: Record<string, unknown>) => ({
            id: String(row.id || row.code || ''),
            code: String(row.code || ''),
            sourceType: 'cotation' as const,
            payload: row,
          })).filter((row) => row.code && normalizeTextKey(parseClientNameFromCotation(row.payload.client)) === clientKey);
          setRemoteReferences(mapped);
          return;
        }
        const { data } = await supabase
          .from('cotation')
          .select('*')
          .ilike('code', `%${q}%`)
          .order('id', { ascending: false })
          .limit(80);
        const mapped = (data || []).map((row: Record<string, unknown>) => ({
          id: String(row.id || row.code || ''),
          code: String(row.code || ''),
          sourceType: 'cotation' as const,
          payload: row,
        })).filter((row) => row.code && normalizeTextKey(parseClientNameFromCotation(row.payload.client)) === clientKey);
        setRemoteReferences(mapped);
        return;
      }

      if (!q) {
        const { data } = await supabase
          .from('AO')
          .select('*')
          .order('ID', { ascending: false })
          .limit(80);
        const mapped = (data || []).map((row: Record<string, unknown>) => ({
          id: String(row.ID || row['Numéro'] || ''),
          code: String(row['Numéro'] || ''),
          sourceType: 'ao' as const,
          payload: row,
        })).filter((row) => row.code && normalizeTextKey(row.payload.Client) === clientKey);
        setRemoteReferences(mapped);
        return;
      }
      const { data } = await supabase
        .from('AO')
        .select('*')
        .ilike('Numéro', `%${q}%`)
        .order('ID', { ascending: false })
        .limit(80);
      const mapped = (data || []).map((row: Record<string, unknown>) => ({
        id: String(row.ID || row['Numéro'] || ''),
        code: String(row['Numéro'] || ''),
        sourceType: 'ao' as const,
        payload: row,
      })).filter((row) => row.code && normalizeTextKey(row.payload.Client) === clientKey);
      setRemoteReferences(mapped);
    };
    run();
  }, [referenceQuery, sourceType, selectedClient]);

  const displayedReferences = useMemo(() => {
    const source = remoteReferences.length > 0 ? remoteReferences : localDisplayedReferences;
    if (sourceType !== 'cotation') return source;
    return source.filter((ref) => {
      const status = normalizeTextKey(ref.payload.statut);
      const code = normalizeTextKey(ref.code);
      return status !== 'template' && !code.startsWith('template-') && !code.startsWith('t-');
    });
  }, [remoteReferences, localDisplayedReferences]);

  useEffect(() => {
    setReferenceQuery(selectedReferenceCode || '');
  }, [selectedReferenceCode]);

  useEffect(() => {
    setSelectedReferenceCode('');
    setReferenceQuery('');
  }, [selectedClient, sourceType]);

  useEffect(() => {
    const p = selectedReference?.payload || {};
    setPoNumber(String(p.po_number || p['PO Number'] || ''));
    setGestionnaireDossier(String(p.gestionnaire_cotation || p['BID manager'] || ''));
    setNatureValue(String(p.nature || p.type || p.titre || ''));
    setInstructionFacturation(String(p.instruction_facturation || selectedClient || ''));
  }, [selectedReference, selectedClient]);

  const financialMeta = useMemo(() => {
    if (!selectedReference || selectedReference.sourceType !== 'cotation') {
      return { vente: '-', achat: '-', marge: '-' };
    }
    const deboursLines = parseJsonArray(selectedReference.payload.debours);
    const prestationsLines = parseJsonArray(selectedReference.payload.prestations);
    const allLines = [...deboursLines, ...prestationsLines];
    const vente = allLines.reduce((sum, item) => sum + Number(item.ttc || item.totalHt || 0), 0);
    const achat = allLines.reduce((sum, item) => sum + Number(item.buy || 0) + Number(item.vatBuy || 0), 0);
    const marge = vente - achat;
    return {
      vente: `${vente.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`,
      achat: `${achat.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`,
      marge: `${marge.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`,
    };
  }, [selectedReference]);

  const leftRows = useMemo(() => {
    const p = selectedReference?.payload || {};
    if (!selectedReference) {
      return [
        ['Montant Vente', '-'],
        ['Montant Achat', '-'],
        ['Montant Marge', '-'],
        ['Régions', '-'],
        ['Service', '-'],
        ['Gestionnaire', '-'],
        ['Devise', '-'],
        ['Mode de transport', '-'],
        ['Statut', '-'],
        ['Deadline', '-'],
      ];
    }
    if (selectedReference.sourceType === 'ao') {
      return [
        ['Montant Vente', '-'],
        ['Montant Achat', '-'],
        ['Montant Marge', '-'],
        ['Régions', '-'],
        ['Service', '-'],
        ['BID Manager', String(p['BID manager'] || '-')],
        ['Type', String(p.type || '-')],
        ['Titre', String(p.titre || '-')],
        ['Date réception', String(p['Date reception'] || '-')],
        ['Date limite', String(p['Date limite'] || '-')],
      ];
    }
    return [
      ['Montant Vente', financialMeta.vente],
      ['Montant Achat', financialMeta.achat],
      ['Montant Marge', financialMeta.marge],
      ['Régions', String(p.Region || p.region || '-')],
      ['Service', String(p.service_vendu || '-')],
      ['Gestionnaire', String(p.gestionnaire_cotation || '-')],
      ['Devise', String(p.devise || '-')],
      ['Mode de transport', String(p['mode de transport'] || '-')],
      ['Statut', String(p.statut || '-')],
      ['Deadline', String(p.Deadline || p.deadline || '-')],
    ];
  }, [selectedReference, financialMeta]);

  const rightContent = useMemo(() => {
    if (!selectedReference) return { debours: [], prestations: [], notes: [] as string[] };
    if (selectedReference.sourceType === 'ao') {
      return {
        debours: [],
        prestations: [],
        notes: [String(selectedReference.payload.commentaire || 'Pas de notes liées à cette AO.')],
      };
    }
    const debours = parseJsonArray(selectedReference.payload.debours);
    const prestations = parseJsonArray(selectedReference.payload.prestations);
    const notes = String(selectedReference.payload.note || '')
      .split('\n')
      .map((n) => n.trim())
      .filter(Boolean);
    return { debours, prestations, notes };
  }, [selectedReference]);

  const documents = useMemo(() => {
    if (selectedReference?.sourceType !== 'cotation') return [] as string[];
    const docsRaw = String(selectedReference.payload.hasfile || '').trim();
    if (!docsRaw) return [];
    try {
      const docs = JSON.parse(docsRaw);
      return Array.isArray(docs) ? docs.map((doc) => String(doc || '')).filter(Boolean) : [];
    } catch {
      return [];
    }
  }, [selectedReference]);

  const deboursTotals = useMemo(() => {
    const rows = rightContent.debours;
    return rows.reduce(
      (acc, item) => {
        acc.qty += Number(item.qty || 0);
        acc.buy += Number(item.buy || 0);
        acc.vatBuy += Number(item.vatBuy || 0);
        acc.ttcAchat += Number(item.buy || 0) + Number(item.vatBuy || 0);
        acc.ttc += Number(item.ttc || item.totalHt || 0);
        acc.marge += Number(item.marge || 0);
        return acc;
      },
      { qty: 0, buy: 0, vatBuy: 0, ttcAchat: 0, ttc: 0, marge: 0 }
    );
  }, [rightContent.debours]);

  const prestationTotals = useMemo(() => {
    const rows = rightContent.prestations;
    return rows.reduce(
      (acc, item) => {
        acc.qty += Number(item.qty || 0);
        acc.buy += Number(item.buy || 0);
        acc.vatBuy += Number(item.vatBuy || 0);
        acc.ttcAchat += Number(item.buy || 0) + Number(item.vatBuy || 0);
        acc.ttc += Number(item.ttc || item.totalHt || 0);
        acc.marge += Number(item.marge || 0);
        return acc;
      },
      { qty: 0, buy: 0, vatBuy: 0, ttcAchat: 0, ttc: 0, marge: 0 }
    );
  }, [rightContent.prestations]);
  const hasEightyPercentData = rightContent.debours.length > 0 || rightContent.prestations.length > 0;

  const generateFfCode = () => {
    const year = new Date().getFullYear();
    const regionRaw =
      String(
        selectedReference?.payload.Region
        || selectedReference?.payload.region
        || ''
      ).toUpperCase().trim();
    const regionMap: Record<string, string> = {
      OUEST: '01',
      SUD: '02',
      EST: '03',
      NORD: '04',
      KINSHASA: '01',
    };
    const regionId = regionMap[regionRaw] || '01';
    const seqKey = `ff-seq-${year}`;
    const previous = Number(window.localStorage.getItem(seqKey) || '67');
    const next = previous + 1;
    window.localStorage.setItem(seqKey, String(next));
    const serial = String(next).padStart(4, '0');
    const generated = `FF${year}${regionId}${serial}`;
    setFfCode(generated);
    return generated;
  };

  const handleGenerateAndSaveFf = async () => {
    if (!hasEightyPercentData || isSavingFf) return;
    setIsSavingFf(true);
    setSaveFeedback('');
    const generated = ffCode || generateFfCode();
    const p = selectedReference?.payload || {};
    const payload = {
      code: generated,
      type_source: sourceType,
      reference_source: selectedReference?.code || '',
      po_number: poNumber || null,
      service_vendu: String(p.service_vendu || p.Service || ''),
      gestionnaire_dossier: gestionnaireDossier || null,
      nature: natureValue || null,
      client: selectedClient || null,
      instruction_facturation: instructionFacturation || null,
      debours: rightContent.debours,
      prestations: rightContent.prestations,
      hasfile: String(p.hasfile || ''),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('fiche financière').insert(payload);
    if (error) {
      setSaveFeedback(`Erreur enregistrement: ${error.message}`);
      setIsSavingFf(false);
      return;
    }
    setSaveFeedback(`Fiche financière ${generated} enregistrée.`);
    setIsSavingFf(false);
  };

  const openDocumentPreview = (path: string) => {
    const storagePath = String(path || '').trim();
    if (!storagePath) return;
    const { data } = supabase.storage.from('cotation_docs_filles').getPublicUrl(storagePath);
    const name = storagePath.split('/').pop() || storagePath;
    setDocPreview({ name, url: data.publicUrl });
  };

  const summary = useMemo(() => {
    const debours = rightContent.debours;
    const prestations = rightContent.prestations;
    const totalDeboursAchat = debours.reduce((sum, item) => sum + Number(item.buy || 0) + Number(item.vatBuy || 0), 0);
    const totalDeboursVente = debours.reduce((sum, item) => sum + Number(item.ttc || item.totalHt || 0), 0);
    const margeDebours = totalDeboursVente - totalDeboursAchat;
    const totalPrestations = prestations.reduce((sum, item) => sum + Number(item.ttc || item.totalHt || 0), 0);
    const totalTva = [...debours, ...prestations].reduce((sum, item) => sum + Number(item.vat || 0), 0);
    const margeGlobale = [...debours, ...prestations].reduce((sum, item) => sum + Number(item.marge || 0), 0);
    const totalAFacturer = totalDeboursVente + totalPrestations;
    const margePct = totalAFacturer > 0 ? (margeGlobale / totalAFacturer) * 100 : 0;
    return {
      totalDeboursAchat,
      totalDeboursVente,
      margeDebours,
      totalPrestations,
      totalTva,
      margeGlobale,
      margePct,
      totalAFacturer,
    };
  }, [rightContent]);

  return (
  <div className="border border-slate-200 bg-white rounded-lg p-3 space-y-3">
    <div className="flex items-center justify-between gap-3">
      <div className="text-xl font-semibold inline-flex items-center gap-2">
        <span>Fiche Financière</span>
        {ffCode && (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700 border border-rose-200">
            {ffCode}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!selectedCotationCode}
          onClick={() => {
            if (!selectedCotationCode) return;
            const target = new URL(window.location.origin);
            target.searchParams.set('openCotation', selectedCotationCode);
            setCotationPreviewUrl(target.toString());
          }}
          className="px-2.5 py-1.5 rounded text-white text-xs disabled:opacity-50 bg-gradient-to-r from-indigo-700 to-blue-600"
        >
          {selectedCotationCode ? `Cotation (${selectedCotationCode})` : 'Cotation'}
        </button>
        <button
          type="button"
          onClick={handleGenerateAndSaveFf}
          disabled={!hasEightyPercentData || isSavingFf}
          className="px-2.5 py-1.5 rounded text-white text-xs bg-gradient-to-r from-rose-700 to-red-600 disabled:opacity-50"
        >
          {isSavingFf ? 'Enregistrement...' : 'Générer la FF'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!hasEightyPercentData) return;
            if (!ffCode) generateFfCode();
            setPdfPreviewOpen(true);
          }}
          disabled={!hasEightyPercentData}
          className="px-2.5 py-1.5 rounded text-white text-xs bg-gradient-to-r from-slate-700 to-slate-900 disabled:opacity-50"
        >
          Générer le PDF
        </button>
      </div>
    </div>
    <div className="text-xs text-slate-500">Saisie et suivi des informations financières</div>
    {saveFeedback && <div className="text-xs px-2 py-1 rounded border border-slate-200 bg-slate-50">{saveFeedback}</div>}
    <div className="grid grid-cols-1 xl:grid-cols-[20%_80%] gap-3">
      <div className="border border-slate-200 rounded overflow-hidden">
        <table className="w-full table-fixed text-xs">
          <tbody>
            <tr className="border-b border-slate-200">
              <td className="px-2 py-2 font-semibold bg-slate-50 w-[42%]">Client</td>
              <td className="px-2 py-2">
                <select
                  className="w-full border border-slate-200 rounded px-2 py-1.5"
                  value={selectedClient}
                  onChange={(e) => setSelectedClient(e.target.value)}
                >
                  <option value="">Sélectionner un client</option>
                  {clientOptions.map((client) => (
                    <option key={client} value={client}>{client}</option>
                  ))}
                </select>
              </td>
            </tr>
            <tr className="border-b border-slate-200">
              <td className="px-2 py-2 font-semibold bg-slate-50">Type source</td>
              <td className="px-2 py-2">
                <select
                  className="w-full border border-slate-200 rounded px-2 py-1.5"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as SourceType)}
                >
                  <option value="cotation">Cotation</option>
                  <option value="ao">AO</option>
                </select>
              </td>
            </tr>
            <tr className="border-b border-slate-200">
              <td className="px-2 py-2 font-semibold bg-slate-50">Reference ({sourceType === 'cotation' ? 'Cotation' : 'AO'})</td>
              <td className="px-2 py-2">
                <input
                  list="dossiers-reference-suggestions"
                  className="w-full border border-slate-200 rounded px-2 py-1.5"
                  value={referenceQuery}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedReferenceCode(displayedReferences.some((ref) => ref.code === next) ? next : '');
                    setReferenceQuery(next);
                  }}
                  placeholder={`Saisir ou choisir une ${sourceType === 'cotation' ? 'cotation' : 'AO'}`}
                />
                <datalist id="dossiers-reference-suggestions">
                  {displayedReferences.map((ref) => {
                    const status = String(ref.payload.statut || (ref.sourceType === 'ao' ? 'AO' : 'Sans statut'));
                    return <option key={ref.id} value={ref.code}>{`${ref.code} - ${status}`}</option>;
                  })}
                </datalist>
              </td>
            </tr>
            <tr className="border-b border-slate-200">
              <td className="px-2 py-2 font-semibold bg-slate-50">PO Number</td>
              <td className="px-2 py-2">
                <input
                  className="w-full border border-slate-200 rounded px-2 py-1.5"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="PO Number"
                />
              </td>
            </tr>
            <tr className="border-b border-slate-200">
              <td className="px-2 py-2 font-semibold bg-slate-50">Gestionnaire Dossier</td>
              <td className="px-2 py-2">
                <select
                  className="w-full border border-slate-200 rounded px-2 py-1.5"
                  value={gestionnaireDossier}
                  onChange={(e) => setGestionnaireDossier(e.target.value)}
                >
                  <option value="">
                    {selectedRegionLabel
                      ? `Sélectionner (${selectedRegionLabel})`
                      : 'Sélectionner un gestionnaire'}
                  </option>
                  {gestionnaireOptions.map((email) => (
                    <option key={email} value={email}>
                      {agentNameByEmail[email.toLowerCase()]
                        ? `${agentNameByEmail[email.toLowerCase()]} (${email})`
                        : email}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
            <tr className="border-b border-slate-200">
              <td className="px-2 py-2 font-semibold bg-slate-50">Nature</td>
              <td className="px-2 py-2">
                <input
                  className="w-full border border-slate-200 rounded px-2 py-1.5"
                  value={natureValue}
                  onChange={(e) => setNatureValue(e.target.value)}
                  placeholder="Nature"
                />
              </td>
            </tr>
            <tr className="border-b border-slate-200">
              <td className="px-2 py-2 font-semibold bg-slate-50">Instruction facturation</td>
              <td className="px-2 py-2">
                <textarea
                  className="w-full border border-slate-200 rounded px-2 py-1.5"
                  rows={2}
                  value={instructionFacturation}
                  onChange={(e) => setInstructionFacturation(e.target.value)}
                  placeholder="Instruction de facturation"
                />
              </td>
            </tr>
            {leftRows.map(([label, value]) => (
              <tr key={label} className="border-b border-slate-200 last:border-b-0">
                <td className="px-2 py-2 font-semibold bg-slate-50">{label}</td>
                <td className="px-2 py-2">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-slate-200 p-2 text-xs">
          <div className="font-semibold mb-2">Documents attaché</div>
          <div className="space-y-1">
            {documents.length === 0 && <div className="text-slate-500">Aucun document.</div>}
            {documents.slice(0, 8).map((doc, idx) => (
              <button
                key={`doc-${idx}`}
                type="button"
                onClick={() => openDocumentPreview(doc)}
                className="w-full text-left truncate text-blue-700 hover:underline"
                title={doc}
              >
                - {doc.split('/').pop() || doc}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="space-y-3 mr-3">
        <div className="border border-slate-200 rounded overflow-hidden">
          <div className="overflow-x-hidden">
            <table className="w-full text-[11px] table-auto">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-2 py-2 text-left">Débours</th>
                  <th className="px-2 py-2 text-left">Unité</th>
                  <th className="px-2 py-2 text-right">Qty</th>
                  <th className="px-2 py-2 text-right">PU</th>
                  <th className="px-2 py-2 text-right">Total HT</th>
                  <th className="px-2 py-2 text-right">TVA 16%</th>
                  <th className="px-2 py-2 text-right">TTC</th>
                  <th className="px-2 py-2 text-right bg-indigo-50">UP Buy</th>
                  <th className="px-2 py-2 text-right bg-indigo-50">Buy</th>
                  <th className="px-2 py-2 text-right bg-indigo-50">TVA 16%</th>
                  <th className="px-2 py-2 text-right bg-indigo-50">TTC Achat</th>
                  <th className="px-2 py-2 text-right">Marge</th>
                  <th className="px-2 py-2 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {rightContent.debours.length === 0 ? (
                  <tr><td colSpan={13} className="px-2 py-3 text-slate-500">Aucun débours</td></tr>
                ) : rightContent.debours.slice(0, 12).map((item, idx) => (
                  <tr key={`deb-${idx}`} className="border-t border-slate-200 transition-transform duration-150 hover:scale-[1.01] hover:bg-slate-50">
                    <td className="px-2 py-2 font-semibold">{String(item.designation || '-')}</td>
                    <td className="px-2 py-2 text-left">{String(item.uomSymbol || item.unit || '-')}</td>
                    <td className="px-2 py-2 text-right">{fmt2(item.qty)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(item.up)}</td>
                    <td className="px-2 py-2 text-right font-semibold">{fmt2(item.totalHt)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(item.vat)}</td>
                    <td className="px-2 py-2 text-right font-semibold">{fmt2(item.ttc || item.totalHt)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(item.upBuy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50 font-semibold">{fmt2(item.buy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(item.vatBuy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50 font-semibold">{fmt2(Number(item.buy || 0) + Number(item.vatBuy || 0))}</td>
                    <td className="px-2 py-2 text-right">{fmt2(item.marge)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(Number(item.totalHt || 0) > 0 ? (Number(item.marge || 0) / Number(item.totalHt || 0)) * 100 : 0)}%</td>
                  </tr>
                ))}
                {rightContent.debours.length > 0 && (
                  <tr className="border-t border-slate-300 bg-slate-50 font-bold">
                    <td className="px-2 py-2">TOTAL</td>
                    <td className="px-2 py-2 text-left">-</td>
                    <td className="px-2 py-2 text-right">{fmt2(deboursTotals.qty)}</td>
                    <td className="px-2 py-2 text-right">-</td>
                    <td className="px-2 py-2 text-right">-</td>
                    <td className="px-2 py-2 text-right">-</td>
                    <td className="px-2 py-2 text-right">{fmt2(deboursTotals.ttc)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">-</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(deboursTotals.buy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(deboursTotals.vatBuy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(deboursTotals.ttcAchat)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(deboursTotals.marge)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(deboursTotals.ttc > 0 ? (deboursTotals.marge / deboursTotals.ttc) * 100 : 0)}%</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="border border-slate-200 rounded overflow-hidden">
          <div className="overflow-x-hidden">
            <table className="w-full text-[11px] table-auto">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-2 py-2 text-left">Prestation</th>
                  <th className="px-2 py-2 text-left">Unité</th>
                  <th className="px-2 py-2 text-right">Qty</th>
                  <th className="px-2 py-2 text-right">PU</th>
                  <th className="px-2 py-2 text-right">Total HT</th>
                  <th className="px-2 py-2 text-right">TVA 16%</th>
                  <th className="px-2 py-2 text-right">TTC</th>
                  <th className="px-2 py-2 text-right bg-indigo-50">UP Buy</th>
                  <th className="px-2 py-2 text-right bg-indigo-50">Buy</th>
                  <th className="px-2 py-2 text-right bg-indigo-50">TVA 16%</th>
                  <th className="px-2 py-2 text-right bg-indigo-50">TTC Achat</th>
                  <th className="px-2 py-2 text-right">Marge</th>
                  <th className="px-2 py-2 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {rightContent.prestations.length === 0 ? (
                  <tr><td colSpan={13} className="px-2 py-3 text-slate-500">Aucune prestation</td></tr>
                ) : rightContent.prestations.slice(0, 12).map((item, idx) => (
                  <tr key={`pres-${idx}`} className="border-t border-slate-200 transition-transform duration-150 hover:scale-[1.01] hover:bg-slate-50">
                    <td className="px-2 py-2 font-semibold">{String(item.designation || '-')}</td>
                    <td className="px-2 py-2 text-left">{String(item.uomSymbol || item.unit || '-')}</td>
                    <td className="px-2 py-2 text-right">{fmt2(item.qty)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(item.up)}</td>
                    <td className="px-2 py-2 text-right font-semibold">{fmt2(item.totalHt)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(item.vat)}</td>
                    <td className="px-2 py-2 text-right font-semibold">{fmt2(item.ttc || item.totalHt)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(item.upBuy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50 font-semibold">{fmt2(item.buy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(item.vatBuy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50 font-semibold">{fmt2(Number(item.buy || 0) + Number(item.vatBuy || 0))}</td>
                    <td className="px-2 py-2 text-right">{fmt2(item.marge)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(Number(item.totalHt || 0) > 0 ? (Number(item.marge || 0) / Number(item.totalHt || 0)) * 100 : 0)}%</td>
                  </tr>
                ))}
                {rightContent.prestations.length > 0 && (
                  <tr className="border-t border-slate-300 bg-slate-50 font-bold">
                    <td className="px-2 py-2">TOTAL</td>
                    <td className="px-2 py-2 text-left">-</td>
                    <td className="px-2 py-2 text-right">{fmt2(prestationTotals.qty)}</td>
                    <td className="px-2 py-2 text-right">-</td>
                    <td className="px-2 py-2 text-right">-</td>
                    <td className="px-2 py-2 text-right">-</td>
                    <td className="px-2 py-2 text-right">{fmt2(prestationTotals.ttc)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">-</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(prestationTotals.buy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(prestationTotals.vatBuy)}</td>
                    <td className="px-2 py-2 text-right bg-indigo-50">{fmt2(prestationTotals.ttcAchat)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(prestationTotals.marge)}</td>
                    <td className="px-2 py-2 text-right">{fmt2(prestationTotals.ttc > 0 ? (prestationTotals.marge / prestationTotals.ttc) * 100 : 0)}%</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="border border-slate-200 rounded overflow-hidden text-xs">
          <div className="px-2 py-2 font-semibold bg-slate-50 border-b border-slate-200 text-rose-700">Récapitulatif</div>
          <div className="grid grid-cols-1 md:grid-cols-4">
            <div className="border-r border-b border-slate-200 p-2"><div className="text-[10px] text-slate-500">TOTAL DÉBOURS ACHAT</div><div className="font-semibold">{summary.totalDeboursAchat.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
            <div className="border-r border-b border-slate-200 p-2"><div className="text-[10px] text-slate-500">TOTAL DÉBOURS VENTE</div><div className="font-semibold text-emerald-700">{summary.totalDeboursVente.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
            <div className="border-r border-b border-slate-200 p-2"><div className="text-[10px] text-slate-500">MARGE DÉBOURS</div><div className="font-semibold text-rose-700">{summary.margeDebours.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
            <div className="border-b border-slate-200 p-2"><div className="text-[10px] text-slate-500">PRESTATIONS</div><div className="font-semibold text-violet-700">{summary.totalPrestations.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>

            <div className="border-r border-slate-200 p-2"><div className="text-[10px] text-slate-500">TOTAL TVA</div><div className="font-semibold">{summary.totalTva.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
            <div className="border-r border-slate-200 p-2"><div className="text-[10px] text-slate-500">MARGE GLOBALE</div><div className="font-semibold">{summary.margeGlobale.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
            <div className="border-r border-slate-200 p-2"><div className="text-[10px] text-slate-500">% MARGE</div><div className="font-semibold">{summary.margePct.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</div></div>
            <div className="p-2 bg-rose-700 text-white"><div className="text-[10px]">TOTAL À FACTURER</div><div className="font-semibold">{summary.totalAFacturer.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
          </div>
        </div>
      </div>
    </div>
    {docPreview && (
      <div className="fixed inset-0 z-[120] bg-black/50 flex items-center justify-center p-4">
        <div className="w-full max-w-6xl h-[88vh] bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between">
            <div className="text-sm font-semibold truncate">{docPreview.name}</div>
            <button
              type="button"
              onClick={() => setDocPreview(null)}
              className="px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50"
            >
              Fermer
            </button>
          </div>
          <iframe src={docPreview.url} title={docPreview.name} className="w-full flex-1" />
        </div>
      </div>
    )}
    {cotationPreviewUrl && (
      <div className="fixed inset-0 z-[130] bg-black/50 flex items-center justify-center p-4">
        <div className="w-full max-w-[96vw] h-[92vh] bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between">
            <div className="text-sm font-semibold truncate">
              Aperçu cotation {selectedCotationCode ? `- ${selectedCotationCode}` : ''}
            </div>
            <button
              type="button"
              onClick={() => setCotationPreviewUrl(null)}
              className="px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50"
            >
              Fermer
            </button>
          </div>
          <iframe src={cotationPreviewUrl} title="Cotation Preview" className="w-full flex-1" />
        </div>
      </div>
    )}
    <GrilleFacturationModal
      isOpen={pdfPreviewOpen}
      onClose={() => setPdfPreviewOpen(false)}
      data={{
        code: ffCode || '-',
        type_source: sourceType === 'cotation' ? 'Cotation' : 'AO',
        reference_source: selectedReference?.code || '-',
        date_fiche: new Date().toLocaleDateString('fr-FR'),
        po_number: String(selectedReference?.payload?.po_number || selectedReference?.payload?.['PO Number'] || ''),
        bureau: String(selectedReference?.payload?.Region || selectedReference?.payload?.region || '-'),
        client: selectedClient || '-',
        service_vendu: String(selectedReference?.payload?.service_vendu || selectedReference?.payload?.Service || '-'),
        gestionnaire_dossier: gestionnaireDossier || '',
        categorie_nature: natureValue || '',
        mouvement: String(selectedReference?.payload?.mouvement || ''),
        devise: String(selectedReference?.payload?.devise || 'USD'),
        nature: natureValue || '',
        instruction_facturation: instructionFacturation || selectedClient || '',
        debours: rightContent.debours,
        prestation: rightContent.prestations,
        totalDeboursAchat: summary.totalDeboursAchat,
        totalDeboursVente: summary.totalDeboursVente,
        margeDebours: summary.margeDebours,
        totalPrestations: summary.totalPrestations,
        totalTva: summary.totalTva,
        margeGlobale: summary.margeGlobale,
        margePct: summary.margePct,
        totalAFacturer: summary.totalAFacturer,
      }}
    />
  </div>
  );
};

const FinancialListCapture = ({
  title,
  activeMenu,
  onMenuChange,
  variant = 'list',
}: {
  title: string;
  activeMenu: string;
  onMenuChange?: (menu: string) => void;
  variant?: 'list' | 'nouveau-dossier';
}) => {
  const isNouveauDossierPicker = variant === 'nouveau-dossier';
  const [rows, setRows] = useState<FinancialSheetRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [activeRegion, setActiveRegion] = useState('Global');
  const [contextMenu, setContextMenu] = useState<{ row: FinancialSheetRow; x: number; y: number } | null>(null);
  const [dossierCrudModal, setDossierCrudModal] = useState<{
    mode: 'create' | 'read' | 'edit';
    rowId: number | null;
  } | null>(null);
  const [dossierCrudSaving, setDossierCrudSaving] = useState(false);
  const [dossierCrudForm, setDossierCrudForm] = useState({
    dateOuverture: '',
    numeroDossier: '',
    numeroGrille: '',
    numeroCotation: '',
    service: '',
    eta: '',
    ata: '',
    client: '',
    statut: 'En attente',
  });
  const [viewModalRow, setViewModalRow] = useState<FinancialSheetRow | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editPayload, setEditPayload] = useState<{
    type_source: string;
    po_number: string;
    service_vendu: string;
    gestionnaire_dossier: string;
    nature: string;
    instruction_facturation: string;
  }>({
    type_source: '',
    po_number: '',
    service_vendu: '',
    gestionnaire_dossier: '',
    nature: '',
    instruction_facturation: '',
  });
  const [editDeboursRows, setEditDeboursRows] = useState<Array<Record<string, unknown>>>([]);
  const [editPrestationsRows, setEditPrestationsRows] = useState<Array<Record<string, unknown>>>([]);
  const [lineContextMenu, setLineContextMenu] = useState<{
    x: number;
    y: number;
    type: 'debours' | 'prestations';
    index: number;
    category: string;
  } | null>(null);
  const [editingLineModal, setEditingLineModal] = useState<{
    type: 'debours' | 'prestations';
    index: number;
    designation: string;
    category: string;
    unit: string;
    qty: string;
    up: string;
    upBuy: string;
    vat: string;
    vatBuy: string;
  } | null>(null);
  const [libelleRows, setLibelleRows] = useState<Array<Record<string, unknown>>>([]);
  const [pdfModalRow, setPdfModalRow] = useState<FinancialSheetRow | null>(null);
  const [queueCotationPreviewRow, setQueueCotationPreviewRow] = useState<Record<string, unknown> | null>(null);
  const [queueCotationPreviewLoading, setQueueCotationPreviewLoading] = useState(false);
  const [queueCotationDocPreview, setQueueCotationDocPreview] = useState<{ name: string; url: string } | null>(null);
  const [queueCotationRejectHistoryOpen, setQueueCotationRejectHistoryOpen] = useState(false);
  const [linkedCotationByFfId, setLinkedCotationByFfId] = useState<Record<number, Record<string, unknown> | null>>({});
  const [agentNameByEmail, setAgentNameByEmail] = useState<Record<string, string>>({});
  const [signatureByEmail, setSignatureByEmail] = useState<Record<string, string | null>>({});
  const [collapseFinancial, setCollapseFinancial] = useState(true);
  const [collapseCotation, setCollapseCotation] = useState(true);
  const [collapseDocuments, setCollapseDocuments] = useState(true);
  const [validationSaving, setValidationSaving] = useState<string | null>(null);
  const [openDossierModalRow, setOpenDossierModalRow] = useState<FinancialSheetRow | null>(null);
  const [openDossierModalOpen, setOpenDossierModalOpen] = useState(false);
  const [openDossier2ModalOpen, setOpenDossier2ModalOpen] = useState(false);
  const [openDossier2Meta, setOpenDossier2Meta] = useState<OpenDossier2Meta>({ mov: 'IMPORT', mode: '' });
  const [openDossier2ExtraValues, setOpenDossier2ExtraValues] = useState<Record<string, string>>({});
  const [openDossier2Containers, setOpenDossier2Containers] = useState<OpenDossierContainerRow[]>([]);
  const [openDossier2AirCargo, setOpenDossier2AirCargo] = useState<OpenDossierAirCargoRow[]>([]);
  const [openDossier2Documentation, setOpenDossier2Documentation] = useState<DossierDocumentationItem[]>([]);
  const [openDossierFfOptional, setOpenDossierFfOptional] = useState(false);
  const [openDossierServiceFilter, setOpenDossierServiceFilter] = useState<{ name: string; code: string } | null>(null);
  const [declarantSuggestions, setDeclarantSuggestions] = useState<string[]>([]);
  const [openDossierGenerating, setOpenDossierGenerating] = useState(false);
  const [generatedDossierNumber, setGeneratedDossierNumber] = useState('');
  const [savingDossier, setSavingDossier] = useState(false);
  const [openDossierEligibleRows, setOpenDossierEligibleRows] = useState<FinancialSheetRow[]>([]);
  const [openDossierFfInput, setOpenDossierFfInput] = useState('');
  const [openDossierEligibleLoading, setOpenDossierEligibleLoading] = useState(false);
  const [openDossierSuggestionsOpen, setOpenDossierSuggestionsOpen] = useState(false);
  const [openDossierForm, setOpenDossierForm] = useState({
    dateOuverture: '',
    dateDebutEstime: '',
    eta: '',
    ata: '',
    transportMode: '',
    maritimeOption: '',
    scopeOfWork: '',
    colisSummary: '',
    grossMass: '',
    volume: '',
    client: '',
    personneContact: '',
    numCotation: '',
    montantCotation: '',
    service: '',
  });
  const [openDossierPocOptions, setOpenDossierPocOptions] = useState<Array<{ label: string; value: string }>>([]);
  const [openDossierPocModalOpen, setOpenDossierPocModalOpen] = useState(false);
  const [openDossierPocClient, setOpenDossierPocClient] = useState<{ id: number; nom: string } | null>(null);
  const [openDossierPocRows, setOpenDossierPocRows] = useState<Array<Record<string, unknown>>>([]);
  const [openDossierPocSearch, setOpenDossierPocSearch] = useState('');
  const [openDossierPocForm, setOpenDossierPocForm] = useState({ nom_complet: '', email: '', contact: '', fonction: '' });
  const [openDossierEditingPoc, setOpenDossierEditingPoc] = useState<Record<string, unknown> | null>(null);
  const [openDossierPocSaving, setOpenDossierPocSaving] = useState(false);
  const [openedDossierByFfCode, setOpenedDossierByFfCode] = useState<Record<string, { id: number; numero: string }>>({});
  const [linkedFfByDossierId, setLinkedFfByDossierId] = useState<Record<number, FinancialSheetRow | null>>({});
  const [dossierPreviewRow, setDossierPreviewRow] = useState<FinancialSheetRow | null>(null);
  const [showRejectSidebar, setShowRejectSidebar] = useState(false);
  const [rejectSidebarMode, setRejectSidebarMode] = useState<'new' | 'history'>('new');
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const { agent } = useAuth();
  const { hasPermission, canView } = usePermission();

  const ffActionAllowed = (action: string) =>
    hasPermission('dossiers-fiche-financiere', action) || canView('paramettre') || canView('dossiers');

  /** Validation par niveau : aucun bypass — uniquement la permission explicite sur ce niveau. */
  const ffValidationLevelAllowed = (action: string) => hasPermission('dossiers-fiche-financiere', action);
  const ffValidationUiAllowed = (action: string) =>
    ffValidationLevelAllowed(action) ||
    hasPermission('dossiers-fiche-financiere', 'valider') ||
    canView('paramettre') ||
    canView('dossiers');

  const isValidationQueue = activeMenu === 'dossiers-fiche-financiere-attente-validation';
  const isOpeningQueue = activeMenu === 'dossiers-fiche-financiere-attente-ouverture-dossier';
  const isOpenedWaitingQueue = activeMenu === 'dossiers-ouvert-file-attente';
  const normalizeCodeKey = (value: unknown) =>
    String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  const extractReferenceCandidates = (reference: string) => {
    const raw = String(reference || '').trim();
    if (!raw) return [] as string[];
    const parts = raw
      .split(/[\s,;|/\\]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    const regexMatches = raw.match(/[A-Za-z]{2,6}\d{5,}|SGL-\d{1,6}-\d{2}/g) || [];
    return Array.from(new Set([raw, ...parts, ...regexMatches]));
  };
  const toDateInputValue = (value: unknown) => {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toISOString().slice(0, 10);
  };
  const formatDateFr = (value: unknown) => {
    const raw = String(value || '').trim();
    if (!raw) return '-';
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleDateString('fr-FR');
  };
  const mapTransportToMode = (transportRaw: unknown) => {
    const key = normalizeTextKey(transportRaw);
    if (key.includes('marit')) return 'MARITIME';
    if (key.includes('air') || key.includes('aer')) return 'AIR';
    if (key.includes('rout') || key.includes('road')) return 'ROUTE';
    if (key.includes('fluv')) return 'FLUVIAL';
    return '';
  };
  const serviceBadgeClass = (serviceRaw: unknown) => {
    const key = normalizeTextKey(serviceRaw);
    if (key.includes('air') || key.includes('aer')) return 'bg-gradient-to-r from-sky-600 to-blue-700 text-white';
    if (key.includes('marit')) return 'bg-gradient-to-r from-cyan-700 to-teal-700 text-white';
    if (key.includes('route') || key.includes('road')) return 'bg-gradient-to-r from-amber-600 to-orange-700 text-white';
    if (key.includes('custom')) return 'bg-gradient-to-r from-fuchsia-600 to-purple-700 text-white';
    return 'bg-gradient-to-r from-slate-600 to-slate-700 text-white';
  };
  const statutBadgeClass = (statusRaw: unknown) => {
    const key = normalizeTextKey(statusRaw);
    if (key.includes('attente')) return 'bg-gradient-to-r from-amber-500 to-orange-600 text-white';
    if (key.includes('livrer')) return 'bg-gradient-to-r from-emerald-500 to-green-600 text-white';
    if (key.includes('facturer')) return 'bg-gradient-to-r from-blue-600 to-indigo-700 text-white';
    if (key.includes('clotur')) return 'bg-gradient-to-r from-slate-700 to-slate-900 text-white';
    return 'bg-gradient-to-r from-slate-500 to-slate-700 text-white';
  };
  const matchesOpenDossierServiceFilter = (row: FinancialSheetRow) => {
    if (!openDossierServiceFilter) return true;
    const wantedName = normalizeTextKey(openDossierServiceFilter.name);
    const wantedCode = normalizeTextKey(openDossierServiceFilter.code);
    const svc = normalizeTextKey(row.service_vendu);
    if (!wantedName && !wantedCode) return true;
    if (wantedName && (svc === wantedName || svc.includes(wantedName) || wantedName.includes(svc))) return true;
    if (wantedCode && svc.includes(wantedCode)) return true;
    return false;
  };
  const openDossierEligibleForPicker = useMemo(
    () => openDossierEligibleRows.filter(matchesOpenDossierServiceFilter),
    [openDossierEligibleRows, openDossierServiceFilter]
  );
  const openDossierFilteredSuggestions = useMemo(() => {
    const q = normalizeTextKey(openDossierFfInput);
    const base = openDossierEligibleForPicker;
    if (!q) return base.slice(0, 40);
    return base
      .filter((row) =>
        [
          row.code,
          row.client,
          row.region,
          row.service_vendu,
          row['mode de transport'],
          row.reference_source,
        ]
          .map((v) => normalizeTextKey(v))
          .some((v) => v.includes(q))
      )
      .slice(0, 50);
  }, [openDossierEligibleForPicker, openDossierFfInput]);

  const openDossier2Totals = useMemo(() => {
    if (!openDossierModalRow) return { totalAFacturer: 0, totalDeboursAchat: 0, marge: 0 };
    return getFinancialTotals(openDossierModalRow);
  }, [openDossierModalRow]);

  const loadRows = async () => {
    setLoading(true);
    const { data: agentsRows } = await supabase
      .from('AGENTS')
      .select('email, Nom, signature');
    const nextAgentMap: Record<string, string> = {};
    const nextSignatureMap: Record<string, string | null> = {};
    for (const row of (agentsRows || []) as Array<Record<string, unknown>>) {
      const email = String(row.email || '').trim().toLowerCase();
      if (!email) continue;
      const name = String(row.Nom || '').trim();
      if (name) nextAgentMap[email] = name;
      const sigRaw = row.signature;
      nextSignatureMap[email] =
        typeof sigRaw === 'string' && sigRaw.trim() ? sigRaw.trim() : null;
    }
    setAgentNameByEmail(nextAgentMap);
    setSignatureByEmail(nextSignatureMap);
    if (isOpenedWaitingQueue) {
      const { data } = await supabase
        .from('dossier')
        .select('*')
        .order('ID', { ascending: false });
      const rawRows = (data || []) as Array<Record<string, unknown>>;
      const cotationCodes = Array.from(
        new Set(
          rawRows
            .map((row) => String(row['Numéro cotation'] || '').trim())
            .filter(Boolean)
        )
      );
      const cotationByCode: Record<string, Record<string, unknown>> = {};
      if (cotationCodes.length > 0) {
        const { data: cotRows } = await supabase
          .from('cotation')
          .select('*')
          .in('code', cotationCodes);
        for (const cot of ((cotRows || []) as Array<Record<string, unknown>>)) {
          const code = String(cot.code || '').trim();
          if (code) cotationByCode[code] = cot;
        }
      }
      const dossierRows = rawRows.map((row, index) => {
        const cotationCode = String(row['Numéro cotation'] || '').trim();
        const linkedCotation = cotationByCode[cotationCode];
        return {
        id: Number(row.ID || row.id || index + 1),
        code: String(row['Numero dossier'] || row['Numéro de dossier'] || ''),
        reference_source: String(row['Numéro de grille'] || ''),
        client: String(linkedCotation?.client_name || linkedCotation?.Client || row.client || row['Client'] || ''),
        debours: [],
        prestations: [],
        created_at: String(row['date ouverture dosser'] || row['created at'] || row.updated || ''),
        service_vendu: String(row['Service'] || row.service || ''),
        gestionnaire_dossier: String(row['created by'] || ''),
        validation_commercial: null,
        validation_operation: null,
        validation_finances: null,
        validation_dg: null,
        statut: String(row.statut || 'En attente'),
        region: String(linkedCotation?.Region || linkedCotation?.region || ''),
        ...row,
        };
      }) as FinancialSheetRow[];
      const grilleCodes = Array.from(
        new Set(dossierRows.map((row) => String(row['Numéro de grille'] || row.reference_source || '').trim()).filter(Boolean))
      );
      const cotCodes = Array.from(
        new Set(dossierRows.map((row) => String(row['Numéro cotation'] || '').trim()).filter(Boolean))
      );
      const linkedByGrid: Record<string, FinancialSheetRow> = {};
      const linkedByCotation: Record<string, FinancialSheetRow> = {};
      if (grilleCodes.length > 0) {
        const { data: ffByGrid } = await supabase.from('fiche financière').select('*').in('code', grilleCodes);
        for (const ff of ((ffByGrid || []) as FinancialSheetRow[])) {
          const code = String(ff.code || '').trim();
          if (code) linkedByGrid[code] = ff;
        }
      }
      if (cotCodes.length > 0) {
        const { data: ffByCot } = await supabase.from('fiche financière').select('*').in('reference_source', cotCodes);
        for (const ff of ((ffByCot || []) as FinancialSheetRow[])) {
          const code = String(ff.reference_source || '').trim();
          if (code && !linkedByCotation[code]) linkedByCotation[code] = ff;
        }
      }
      const nextLinkedFfByDossierId: Record<number, FinancialSheetRow | null> = {};
      for (const dossierRow of dossierRows) {
        const dossierId = Number(dossierRow.ID || dossierRow.id);
        const grid = String(dossierRow['Numéro de grille'] || dossierRow.reference_source || '').trim();
        const cot = String(dossierRow['Numéro cotation'] || '').trim();
        nextLinkedFfByDossierId[dossierId] = linkedByGrid[grid] || linkedByCotation[cot] || null;
      }
      setLinkedFfByDossierId(nextLinkedFfByDossierId);
      setRows(dossierRows);
      setLinkedCotationByFfId({});
      setOpenedDossierByFfCode({});
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('fiche financière')
      .select('*')
      .order('id', { ascending: false });
    const financialRows = ((data || []) as FinancialSheetRow[]);
    const cotationReferences = Array.from(
      new Set(
        financialRows
          .filter((row) => normalizeTextKey(row.type_source) === 'cotation')
          .map((row) => String(row.reference_source || '').trim())
          .filter(Boolean)
      )
    );
    const fetchCotationsByReferences = async (codes: string[]) => {
      const chunkSize = 500;
      const all: Record<string, unknown>[] = [];
      for (let i = 0; i < codes.length; i += chunkSize) {
        const chunk = codes.slice(i, i + chunkSize);
        const { data: chunkRows } = await supabase
          .from('cotation')
          .select('*')
          .in('code', chunk);
        if (chunkRows) all.push(...(chunkRows as Record<string, unknown>[]));
      }
      return all;
    };
    const cotationRows = await fetchCotationsByReferences(cotationReferences);
    const cotationList = ((cotationRows || []) as Array<Record<string, unknown>>)
      .map((row) => ({
        code: String(row.code || '').trim(),
        region: String(row.Region || row.region || '').trim(),
        row,
      }))
      .filter((row) => row.code);
    const regionByCode = cotationList.reduce<Record<string, string>>((acc, row) => {
      if (row.region) acc[row.code] = row.region;
      return acc;
    }, {});
    const regionByNormalizedCode = cotationList.reduce<Record<string, string>>((acc, row) => {
      const key = normalizeCodeKey(row.code);
      if (key && row.region) acc[key] = row.region;
      return acc;
    }, {});
    const findRegionFromReference = (reference: unknown) => {
      const rawReference = String(reference || '').trim();
      if (!rawReference) return null;
      if (regionByCode[rawReference]) return regionByCode[rawReference];
      const normalizedReference = normalizeCodeKey(rawReference);
      if (normalizedReference && regionByNormalizedCode[normalizedReference]) {
        return regionByNormalizedCode[normalizedReference];
      }
      const candidates = extractReferenceCandidates(rawReference);
      for (const candidate of candidates) {
        if (regionByCode[candidate]) return regionByCode[candidate];
        const normalizedCandidate = normalizeCodeKey(candidate);
        if (normalizedCandidate && regionByNormalizedCode[normalizedCandidate]) {
          return regionByNormalizedCode[normalizedCandidate];
        }
      }
      const normalizedCandidates = candidates.map((candidate) => normalizeCodeKey(candidate)).filter(Boolean);
      if (normalizedCandidates.length === 0) return null;
      const matched = cotationList.find((row) => {
        const normalizedCode = normalizeCodeKey(row.code);
        if (!normalizedCode) return false;
        return normalizedCandidates.some(
          (candidate) => candidate.includes(normalizedCode) || normalizedCode.includes(candidate)
        );
      });
      return matched?.region || null;
    };
    const findCotationFromReference = (reference: unknown) => {
      const rawReference = String(reference || '').trim();
      if (!rawReference) return null;
      const byExact = cotationList.find((entry) => entry.code === rawReference);
      if (byExact) return byExact.row;
      const normalizedReference = normalizeCodeKey(rawReference);
      const byNormalized = cotationList.find((entry) => normalizeCodeKey(entry.code) === normalizedReference);
      if (byNormalized) return byNormalized.row;
      const candidates = extractReferenceCandidates(rawReference);
      for (const candidate of candidates) {
        const direct = cotationList.find((entry) => entry.code === candidate);
        if (direct) return direct.row;
        const normalizedCandidate = normalizeCodeKey(candidate);
        const normalizedMatch = cotationList.find((entry) => normalizeCodeKey(entry.code) === normalizedCandidate);
        if (normalizedMatch) return normalizedMatch.row;
      }
      const normalizedCandidates = candidates.map((candidate) => normalizeCodeKey(candidate)).filter(Boolean);
      return (
        cotationList.find((entry) => {
          const normalizedCode = normalizeCodeKey(entry.code);
          if (!normalizedCode) return false;
          return normalizedCandidates.some(
            (candidate) => candidate.includes(normalizedCode) || normalizedCode.includes(candidate)
          );
        })?.row || null
      );
    };
    const cotationByFfId: Record<number, Record<string, unknown> | null> = {};
    const { data: openedDossiers } = await supabase.from('dossier').select('ID, "Numero dossier", "Numéro de grille"');
    const nextOpenedDossierByFfCode: Record<string, { id: number; numero: string }> = {};
    for (const d of ((openedDossiers || []) as Array<Record<string, unknown>>)) {
      const ffCode = String(d['Numéro de grille'] || '').trim();
      if (!ffCode) continue;
      nextOpenedDossierByFfCode[ffCode] = {
        id: Number(d.ID || 0),
        numero: String(d['Numero dossier'] || '').trim(),
      };
    }
    setOpenedDossierByFfCode(nextOpenedDossierByFfCode);
    setLinkedFfByDossierId({});
    setRows(
      financialRows.map((row) => {
        const linkedCotation = findCotationFromReference(row.reference_source);
        cotationByFfId[row.id] = linkedCotation;
        return {
          ...row,
          region:
            String(linkedCotation?.Region || linkedCotation?.region || '').trim() ||
            findRegionFromReference(row.reference_source),
        };
      })
    );
    setLinkedCotationByFfId(cotationByFfId);
    setLoading(false);
  };

  useEffect(() => {
    void loadRows();
  }, [activeMenu, isOpenedWaitingQueue]);
  useEffect(() => {
    if (!openDossierModalOpen && !openDossier2ModalOpen) return;
    void loadEligibleFinancialSheetsForDossier();
  }, [openDossierModalOpen, openDossier2ModalOpen]);

  useEffect(() => {
    if (!openDossier2ModalOpen) return;
    void (async () => {
      const { data } = await supabase.from('AGENTS').select('email, Nom').order('Nom', { ascending: true });
      const labels = ((data || []) as Array<Record<string, unknown>>)
        .map((row) => {
          const nom = String(row.Nom || '').trim();
          const email = String(row.email || '').trim();
          return nom && email ? `${nom} - ${email}` : nom || email;
        })
        .filter(Boolean);
      setDeclarantSuggestions(labels);
    })();
  }, [openDossier2ModalOpen]);

  useEffect(() => {
    const loadLibelles = async () => {
      const { data } = await supabase.from('libelle').select('*').order('id', { ascending: true });
      setLibelleRows((data || []) as Array<Record<string, unknown>>);
    };
    void loadLibelles();
  }, []);

  useEffect(() => {
    if (!contextMenu) return;
    const closeMenuOnOutsideClick = (event: MouseEvent) => {
      if (!contextMenuRef.current) return;
      if (contextMenuRef.current.contains(event.target as Node)) return;
      setContextMenu(null);
    };
    const closeMenuOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('mousedown', closeMenuOnOutsideClick);
    window.addEventListener('keydown', closeMenuOnEscape);
    return () => {
      window.removeEventListener('mousedown', closeMenuOnOutsideClick);
      window.removeEventListener('keydown', closeMenuOnEscape);
    };
  }, [contextMenu]);

  const regions = useMemo(
    () => ['Global', ...Array.from(new Set(rows.map((row) => normalizeRegion(row.region)).filter(Boolean)))],
    [rows]
  );

  useEffect(() => {
    if (!regions.includes(activeRegion)) setActiveRegion('Global');
  }, [regions, activeRegion]);

  const deleteRow = async (row: FinancialSheetRow) => {
    const { error } = await supabase.from('fiche financière').delete().eq('id', row.id);
    if (!error) setRows((prev) => prev.filter((item) => item.id !== row.id));
  };
  const openDossierCrudModal = (mode: 'create' | 'read' | 'edit', row?: FinancialSheetRow) => {
    if (!row || mode === 'create') {
      setDossierCrudForm({
        dateOuverture: new Date().toISOString().slice(0, 10),
        numeroDossier: '',
        numeroGrille: '',
        numeroCotation: '',
        service: '',
        eta: '',
        ata: '',
        client: '',
        statut: 'En attente',
      });
      setDossierCrudModal({ mode, rowId: null });
      return;
    }
    setDossierCrudForm({
      dateOuverture: toDateInputValue(row['date ouverture dosser'] || row.created_at),
      numeroDossier: String(row['Numero dossier'] || row.code || ''),
      numeroGrille: String(row['Numéro de grille'] || row.reference_source || ''),
      numeroCotation: String(row['Numéro cotation'] || ''),
      service: String(row['Service'] || row.service_vendu || ''),
      eta: toDateInputValue(row.ETA),
      ata: toDateInputValue(row.ATA),
      client: String(row.client || ''),
      statut: String(row.statut || 'En attente'),
    });
    setDossierCrudModal({ mode, rowId: Number(row.ID || row.id) || null });
  };
  const saveDossierCrud = async () => {
    if (!dossierCrudModal) return;
    const payload: Record<string, unknown> = {
      'date ouverture dosser': dossierCrudForm.dateOuverture || null,
      'Numero dossier': dossierCrudForm.numeroDossier || null,
      'Numéro de grille': dossierCrudForm.numeroGrille || null,
      'Numéro cotation': dossierCrudForm.numeroCotation || null,
      Service: dossierCrudForm.service || null,
      ETA: dossierCrudForm.eta || null,
      ATA: dossierCrudForm.ata || null,
      statut: dossierCrudForm.statut || 'En attente',
      updated: new Date().toISOString(),
    };
    setDossierCrudSaving(true);
    if (dossierCrudModal.mode === 'create') {
      payload['created at'] = new Date().toISOString();
      payload['created by'] = String(agent?.email || '').trim().toLowerCase() || null;
      const { error } = await supabase.from('dossier').insert(payload);
      setDossierCrudSaving(false);
      if (error) {
        void Swal.fire({ icon: 'error', title: 'Erreur', text: error.message || 'Création dossier impossible' });
        return;
      }
      void Swal.fire({ icon: 'success', title: 'Succès', text: 'Dossier créé.' });
      setDossierCrudModal(null);
      await loadRows();
      return;
    }
    if (dossierCrudModal.mode === 'edit' && dossierCrudModal.rowId) {
      const { error } = await supabase.from('dossier').update(payload).eq('ID', dossierCrudModal.rowId);
      setDossierCrudSaving(false);
      if (error) {
        void Swal.fire({ icon: 'error', title: 'Erreur', text: error.message || 'Mise à jour dossier impossible' });
        return;
      }
      void Swal.fire({ icon: 'success', title: 'Succès', text: 'Dossier mis à jour.' });
      setDossierCrudModal(null);
      await loadRows();
      return;
    }
    setDossierCrudSaving(false);
  };
  const deleteOpenedDossier = async (row: FinancialSheetRow) => {
    const rowId = Number(row.ID || row.id);
    if (!rowId) return;
    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'Supprimer ce dossier ?',
      text: String(row.code || row['Numero dossier'] || ''),
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
    });
    if (!confirm.isConfirmed) return;
    const { error } = await supabase.from('dossier').delete().eq('ID', rowId);
    if (error) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: error.message || 'Suppression dossier impossible' });
      return;
    }
    void Swal.fire({ icon: 'success', title: 'Supprimé', text: 'Le dossier a été supprimé.' });
    await loadRows();
  };
  const openOpenedDossierFromQueue = async (dossierId: number) => {
    if (!dossierId) return;
    const { data } = await supabase.from('dossier').select('*').eq('ID', dossierId).single();
    if (!data) return;
    openDossierCrudModal('read', {
      id: Number((data as Record<string, unknown>).ID || dossierId),
      code: String((data as Record<string, unknown>)['Numero dossier'] || ''),
      reference_source: String((data as Record<string, unknown>)['Numéro de grille'] || ''),
      client: String((data as Record<string, unknown>).client || ''),
      debours: [],
      prestations: [],
      created_at: String((data as Record<string, unknown>)['created at'] || ''),
      service_vendu: String((data as Record<string, unknown>)['Service'] || ''),
      gestionnaire_dossier: String((data as Record<string, unknown>)['created by'] || ''),
      validation_commercial: null,
      validation_operation: null,
      validation_finances: null,
      validation_dg: null,
      statut: String((data as Record<string, unknown>).statut || ''),
      ...((data || {}) as Record<string, unknown>),
    });
  };
  const openQueueCotationPreview = async (cotationCodeRaw: unknown) => {
    const cotationCode = String(cotationCodeRaw || '').trim();
    if (!cotationCode) {
      void Swal.fire({ icon: 'info', title: 'Info', text: 'Aucune cotation liée trouvée.' });
      return;
    }
    setQueueCotationPreviewLoading(true);
    const { data, error } = await supabase.from('cotation').select('*').eq('code', cotationCode).maybeSingle();
    setQueueCotationPreviewLoading(false);
    if (error || !data) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: error?.message || 'Cotation introuvable.' });
      return;
    }
    setQueueCotationPreviewRow(data as Record<string, unknown>);
  };
  const queueCotationNoteSections = useMemo(() => {
    const raw = queueCotationPreviewRow?.note;
    if (!raw) return [] as Array<{ type: string; notes: string[] }>;
    if (Array.isArray(raw)) {
      return raw
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const obj = entry as Record<string, unknown>;
          const type = String(obj.type || obj.label || 'Notes').trim();
          const notesRaw = obj.notes;
          const notes = Array.isArray(notesRaw)
            ? notesRaw.map((n) => String(n || '').trim()).filter(Boolean)
            : [String(notesRaw || '').trim()].filter(Boolean);
          if (!notes.length) return null;
          return { type, notes };
        })
        .filter(Boolean) as Array<{ type: string; notes: string[] }>;
    }
    try {
      const parsed = JSON.parse(String(raw));
      if (Array.isArray(parsed)) {
        return parsed
          .map((entry) => {
            if (!entry || typeof entry !== 'object') return null;
            const obj = entry as Record<string, unknown>;
            const type = String(obj.type || obj.label || 'Notes').trim();
            const notesRaw = obj.notes;
            const notes = Array.isArray(notesRaw)
              ? notesRaw.map((n) => String(n || '').trim()).filter(Boolean)
              : [String(notesRaw || '').trim()].filter(Boolean);
            if (!notes.length) return null;
            return { type, notes };
          })
          .filter(Boolean) as Array<{ type: string; notes: string[] }>;
      }
      if (parsed && typeof parsed === 'object') {
        return Object.entries(parsed as Record<string, unknown>)
          .map(([type, notesRaw]) => {
            const notes = Array.isArray(notesRaw)
              ? notesRaw.map((n) => String(n || '').trim()).filter(Boolean)
              : [String(notesRaw || '').trim()].filter(Boolean);
            if (!notes.length) return null;
            return { type, notes };
          })
          .filter(Boolean) as Array<{ type: string; notes: string[] }>;
      }
    } catch {
      // fallback below
    }
    const noteText = String(raw || '').trim();
    return noteText ? [{ type: 'Notes', notes: [noteText] }] : [];
  }, [queueCotationPreviewRow]);
  const queueCotationQuotationDetails = useMemo(() => {
    if (!queueCotationPreviewRow) return [] as Array<Record<string, unknown>>;
    const parseStoredQuotationLinesLocal = (raw: unknown): Array<Record<string, unknown>> => {
      if (!raw) return [];
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        const unpacked = Array.isArray(parsed)
          ? parsed.flatMap((entry: unknown) => {
              if (entry && typeof entry === 'object' && Array.isArray((entry as { items?: unknown[] }).items)) {
                return (entry as { items: unknown[] }).items;
              }
              return [entry];
            })
          : [];
        return unpacked
          .map((item: unknown) => {
            const row = (item || {}) as Record<string, unknown>;
            return {
              id: row.id,
              category: String(row.category || 'Sans categorie'),
              category_fr: String(row.category_fr || row.category || 'Sans categorie'),
              category_en: row.category_en ? String(row.category_en) : undefined,
              designation: String(row.designation || '-'),
              designation_en: row.designation_en ? String(row.designation_en) : undefined,
              unit: String(row.unit || '-'),
              uomSymbol: row.uomSymbol ? String(row.uomSymbol) : undefined,
              hasVat: Boolean(row.hasVat),
              qty: Number(row.qty || 0),
              up: Number(row.up || 0),
              totalHt: Number(row.totalHt || 0),
              vat: Number(row.vat || 0),
              ttc: Number(row.ttc || 0),
              upBuy: Number(row.upBuy || 0),
              buy: Number(row.buy || 0),
              vatBuy: Number(row.vatBuy || 0),
              marge: Number(row.marge || 0),
              linkedHeader: row.linkedHeader ? String(row.linkedHeader) : undefined,
              terminalIds: Array.isArray(row.terminalIds)
                ? row.terminalIds.map((n) => Number(n)).filter((n) => Number.isFinite(n))
                : [],
            };
          })
          .filter((line) => String(line.designation || '').trim().length > 0);
      } catch {
        return [];
      }
    };
    return [
      ...parseStoredQuotationLinesLocal(queueCotationPreviewRow.debours),
      ...parseStoredQuotationLinesLocal(queueCotationPreviewRow.prestations),
    ];
  }, [queueCotationPreviewRow]);
  const queueCotationHeaders = useMemo(() => {
    const parsed = parseJsonArray(queueCotationPreviewRow?.headers);
    return parsed.map((h, idx) => ({
      id: String(h.id || idx),
      designation_fr: String(h.designation_fr || h.label || h.name || ''),
      designation_en: String(h.designation_en || ''),
      type_du_champs: String(h.type_du_champs || h.type || ''),
      option: String(h.option || ''),
      value: String(h.value || ''),
    }));
  }, [queueCotationPreviewRow]);
  const openQueueCotationDocument = (filePath: string) => {
    const storagePath = String(filePath || '').trim();
    if (!storagePath) return;
    const { data } = supabase.storage.from('cotation_docs_filles').getPublicUrl(storagePath);
    const name = storagePath.split('/').pop() || storagePath;
    setQueueCotationDocPreview({ name, url: data.publicUrl });
  };
  const extractClientInitials = (value: unknown) => {
    const raw = String(value || '').trim().toUpperCase();
    if (!raw) return 'XXX';
    const alpha = raw.replace(/[^A-Z0-9\s-]/g, ' ').trim();
    const words = alpha.split(/[\s-]+/).filter(Boolean);
    if (words.length <= 1) {
      const token = (words[0] || alpha).replace(/[^A-Z0-9]/g, '');
      return (token.slice(0, 3) || 'XXX').padEnd(3, 'X');
    }
    const initials = words.map((w) => w[0]).join('');
    return (initials.slice(0, 3) || 'XXX').padEnd(3, 'X');
  };
  const resolveServiceCode = async (serviceNameRaw: unknown) => {
    const serviceName = String(serviceNameRaw || '').trim();
    if (!serviceName) return 'SRV';
    const { data } = await supabase.from('services').select('*');
    const normalize = (v: unknown) => normalizeTextKey(v);
    const match = ((data || []) as Array<Record<string, unknown>>).find(
      (row) => normalize(row.name) === normalize(serviceName)
    ) || ((data || []) as Array<Record<string, unknown>>).find(
      (row) => normalize(row.name).includes(normalize(serviceName)) || normalize(serviceName).includes(normalize(row.name))
    );
    const codeRaw = String(
      match?.code
      || match?.code_service
      || match?.service_code
      || match?.sigle
      || match?.abbreviation
      || serviceName
    ).trim().toUpperCase();
    const clean = codeRaw.replace(/[^A-Z0-9]/g, '');
    return (clean.slice(0, 3) || 'SRV').padEnd(3, 'X');
  };
  const resolveRegionCode = async (regionRaw: unknown) => {
    const regionName = String(regionRaw || '').trim();
    if (!regionName) return '01';
    const { data } = await supabase.from('regions').select('*');
    const normalize = (v: unknown) => normalizeTextKey(v);
    const match = ((data || []) as Array<Record<string, unknown>>).find(
      (row) =>
        normalize(row.name) === normalize(regionName) ||
        normalize(row.designation) === normalize(regionName) ||
        normalize(row.region) === normalize(regionName)
    );
    const idNum = Number(match?.id || 1);
    return String(Number.isFinite(idNum) && idNum > 0 ? idNum : 1).padStart(2, '0');
  };
  const extractDossierNumber = (row: Record<string, unknown>) =>
    String(
      row.numero_dossier ||
      row['Numero dossier'] ||
      row['Numéro de dossier'] ||
      row['numero dossier'] ||
      row.dossier_number ||
      row.code ||
      ''
    ).trim();
  const generateDossierNumberForFf = async (ffRow: FinancialSheetRow) => {
    const year = new Date().getFullYear();
    const serviceCode = await resolveServiceCode(ffRow.service_vendu);
    const clientInitials = extractClientInitials(ffRow.client);
    const regionCode = await resolveRegionCode(ffRow.region);
    const prefix = `${serviceCode}${clientInitials}${year}${regionCode}`;
    const { data: dossierRows } = await supabase.from('dossier').select('*').order('ID', { ascending: false }).limit(1500);
    let maxSeq = 0;
    for (const row of ((dossierRows || []) as Array<Record<string, unknown>>)) {
      const code = extractDossierNumber(row);
      if (!code.startsWith(prefix)) continue;
      const tail = code.slice(prefix.length);
      const seq = Number(tail);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
    return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
  };
  const openDossierFromFinancialSheet = async (ffRow: FinancialSheetRow, variant: 'v1' | 'v2' = 'v1') => {
    const linked = linkedCotationByFfId[ffRow.id] || {};
    const parsePocs = () => {
      const options: Array<{ label: string; value: string }> = [];
      const add = (nameRaw: unknown, contactRaw?: unknown) => {
        const name = String(nameRaw || '').trim();
        const contact = String(contactRaw || '').trim();
        if (!name && !contact) return;
        const label = [name, contact].filter(Boolean).join(' - ');
        const value = label || name || contact;
        if (!value) return;
        if (!options.some((it) => it.value === value)) options.push({ label: value, value });
      };
      add(linked.poc_name, linked.poc_email || linked.poc_phone);
      add(linked['POC Name'], linked['POC Email'] || linked['POC Phone']);
      const clientRaw = String(linked.client || '').trim();
      if (clientRaw) {
        try {
          const parsed = JSON.parse(clientRaw);
          if (parsed && typeof parsed === 'object') {
            add((parsed as Record<string, unknown>).poc_name, (parsed as Record<string, unknown>).poc_email || (parsed as Record<string, unknown>).poc_phone);
          }
        } catch {
          // ignore parsing errors
        }
      }
      return options;
    };
    const fetchClientPocs = async () => {
      const options = parsePocs();
      const pushOption = (nameRaw: unknown, emailRaw?: unknown, phoneRaw?: unknown) => {
        const name = String(nameRaw || '').trim();
        const email = String(emailRaw || '').trim();
        const phone = String(phoneRaw || '').trim();
        const label = [name, email || phone].filter(Boolean).join(' - ');
        if (!label) return;
        if (!options.some((it) => it.value === label)) {
          options.push({ label, value: label });
        }
      };
      const clientName = parseClientNameFromCotation(ffRow.client || linked.client || linked.client_name || linked.Client).trim();
      if (!clientName) return options;
      const { data: clientRows } = await supabase
        .from('clients')
        .select('id, nom')
        .ilike('nom', `%${clientName}%`)
        .limit(20);
      let clientId = Number(clientRows?.[0]?.id || 0);
      if (!clientId && (clientRows || []).length > 0) {
        const wanted = normalizeTextKey(clientName);
        const best = ((clientRows || []) as Array<Record<string, unknown>>).find((row) => {
          const name = normalizeTextKey(row.nom);
          return name === wanted || name.includes(wanted) || wanted.includes(name);
        });
        clientId = Number(best?.id || 0);
      }
      if (clientId > 0) {
        const { data: pocs } = await supabase
          .from('client_poc')
          .select('id, nom_complet, email, contact')
          .eq('id_client', clientId)
          .order('nom_complet', { ascending: true });
        for (const poc of ((pocs || []) as Array<Record<string, unknown>>)) {
          pushOption(poc.nom_complet, poc.email, poc.contact);
        }
      }
      // Fallback: POC embedded in cotation/client JSON
      pushOption(linked.poc_name || linked['POC Name'], linked.poc_email || linked['POC Email'], linked.poc_phone || linked['POC Phone']);
      return options;
    };
    const pocOptions = await fetchClientPocs();
    setOpenDossierPocOptions(pocOptions);
    setOpenDossierModalRow(ffRow);
    if (variant === 'v2') {
      const transport = String(linked['mode de transport'] || linked.mode_transport || ffRow['mode de transport'] || '').trim();
      setOpenDossierFfOptional(false);
      setOpenDossier2Containers([]);
      setOpenDossier2AirCargo([]);
      setOpenDossier2Documentation([]);
      setOpenDossier2Meta({ mov: 'IMPORT', mode: mapTransportToMode(transport) });
      const openMode = mapTransportToMode(transport);
      const linkedRec = linked as Record<string, unknown>;
      setOpenDossier2ExtraValues((prev) => ({
        ...prev,
        modeExpedition: openMode === 'MARITIME' ? prev.modeExpedition || 'FCL-FCL' : '',
        region: String(ffRow.region || linked.Region || linked.region || '').trim(),
        gestionnaireDossier: String(ffRow.gestionnaire_dossier || '').trim(),
        nature: String(ffRow.nature || linked.nature || '').trim(),
        origine: String(linkedRec.origine || linkedRec.Origine || '').trim(),
        pod: String(linkedRec.pod || linkedRec.POD || linkedRec.aod || linkedRec.AOD || '').trim(),
        numeroBl: String(linkedRec.nbl || linkedRec.numero_lta || linkedRec['N° LTA'] || '').trim(),
        shippingLine:
          openMode === 'AIR'
            ? String(
                linkedRec.compagnie_aerienne ||
                  linkedRec['compagnie aerienne'] ||
                  linkedRec.compagnie_maritime ||
                  ''
              ).trim()
            : String(linkedRec.compagnie_maritime || linkedRec['compagnie maritime'] || '').trim(),
      }));
      setOpenDossier2ModalOpen(true);
      setOpenDossierModalOpen(false);
    } else {
      setOpenDossier2ModalOpen(false);
      setOpenDossierModalOpen(true);
    }
    setOpenDossierFfInput(String(ffRow.code || '').trim());
    setOpenDossierSuggestionsOpen(false);
    setOpenDossierForm({
      dateOuverture: new Date().toISOString().slice(0, 10),
      dateDebutEstime: '',
      eta: '',
      ata: '',
      transportMode: String(linked['mode de transport'] || linked.mode_transport || ffRow['mode de transport'] || '').trim(),
      maritimeOption: '',
      scopeOfWork: String(linked.Scope || linked.scope || ffRow.Scope || '').trim(),
      colisSummary: '',
      grossMass: '',
      volume: '',
      client: String(ffRow.client || ''),
      personneContact: String(pocOptions[0]?.value || ''),
      numCotation: String(linked.code || ffRow.reference_source || ''),
      montantCotation: String(toNum2(getFinancialTotals(ffRow).totalAFacturer)),
      service: String(ffRow.service_vendu || linked.service_vendu || ''),
    });
    if (variant !== 'v2') {
      setOpenDossierGenerating(true);
      setGeneratedDossierNumber('');
      try {
        const next = await generateDossierNumberForFf(ffRow);
        setGeneratedDossierNumber(next);
      } catch {
        setGeneratedDossierNumber('');
      } finally {
        setOpenDossierGenerating(false);
      }
    } else {
      setGeneratedDossierNumber('');
    }
  };
  const isOpenDossierFormValid = () =>
    Boolean(openDossierModalRow) &&
    Boolean(generatedDossierNumber) &&
    Boolean(openDossierForm.dateOuverture) &&
    Boolean(openDossierForm.dateDebutEstime) &&
    Boolean(openDossierForm.transportMode) &&
    Boolean(openDossierForm.eta) &&
    Boolean(openDossierForm.ata) &&
    Boolean(openDossierForm.scopeOfWork) &&
    Boolean(openDossierForm.personneContact);
  const isOpenDossier2FormValid = () =>
    Boolean(generatedDossierNumber) &&
    Boolean(openDossierForm.dateOuverture) &&
    (openDossierFfOptional || Boolean(openDossierModalRow));
  const resetOpenDossier2Modal = () => {
    setOpenDossier2ModalOpen(false);
    setOpenDossierModalRow(null);
    setOpenDossierFfInput('');
    setOpenDossierSuggestionsOpen(false);
    setOpenDossierFfOptional(false);
    setOpenDossierServiceFilter(null);
    setOpenDossier2Meta({ mov: 'IMPORT', mode: '' });
    setOpenDossier2ExtraValues({});
    setOpenDossier2Containers([]);
    setOpenDossier2AirCargo([]);
    setOpenDossier2Documentation([]);
  };
  const clearOpenDossierFfLinkedFields = () => {
    setOpenDossierModalRow(null);
    setOpenDossierForm((prev) => ({
      ...prev,
      numCotation: '',
      montantCotation: '',
      personneContact: '',
    }));
    setOpenDossier2ExtraValues((prev) => ({ ...prev, region: '' }));
    setOpenDossierPocOptions([]);
  };
  const mapServiceToMode = (serviceName: string) => {
    const key = normalizeTextKey(serviceName);
    if (key.includes('marit')) return 'MARITIME';
    if (key.includes('air') || key.includes('aer')) return 'AIR';
    if (key.includes('rout') || key.includes('road')) return 'ROUTE';
    if (key.includes('fluv')) return 'FLUVIAL';
    return 'MARITIME';
  };
  const generateDossierNumberFromService = async (serviceName: string) => {
    const pseudoFf = { service_vendu: serviceName, client: 'NOUVEAU', region: '01' } as FinancialSheetRow;
    return generateDossierNumberForFf(pseudoFf);
  };
  const openDossierFromService = async (service: ServiceRow) => {
    const mode = mapServiceToMode(service.name);
    const transportLabel = mode === 'MARITIME' ? 'Maritime' : mode === 'AIR' ? 'Aérien' : mode === 'ROUTE' ? 'Routier' : mode === 'FLUVIAL' ? 'Fluvial' : service.name;
    setOpenDossierFfOptional(true);
    setOpenDossierServiceFilter({ name: service.name, code: service.code });
    setOpenDossierModalRow(null);
    setOpenDossier2Meta({ mov: 'IMPORT', mode });
    setOpenDossier2ExtraValues({
      modeExpedition: mode === 'MARITIME' ? 'FCL-FCL' : '',
      statutFiscalDouanier: '',
    });
    setOpenDossier2Containers([]);
    setOpenDossier2AirCargo([]);
    setOpenDossier2Documentation([]);
    setOpenDossierFfInput('');
    setOpenDossierForm({
      dateOuverture: new Date().toISOString().slice(0, 10),
      dateDebutEstime: '',
      eta: '',
      ata: '',
      transportMode: transportLabel,
      maritimeOption: '',
      scopeOfWork: '',
      colisSummary: '',
      grossMass: '',
      volume: '',
      client: '',
      personneContact: '',
      numCotation: '',
      montantCotation: '',
      service: service.name,
    });
    setOpenDossierPocOptions([]);
    setGeneratedDossierNumber('');
    setOpenDossier2ModalOpen(true);
    void loadEligibleFinancialSheetsForDossier();
  };
  const generateOpenDossierNumber = async () => {
    const region = String(openDossier2ExtraValues.region || '').trim();
    const client = parseClientNameFromCotation(openDossierForm.client).trim();
    const service = String(openDossierForm.service || '').trim();
    const missing: string[] = [];
    if (!region) missing.push('région');
    if (!client) missing.push('client');
    if (!service) missing.push('service');
    if (missing.length > 0) {
      void Swal.fire(
        'Info',
        `Renseignez ${missing.join(', ')} avant de générer le numéro de dossier.`,
        'info'
      );
      return;
    }
    setOpenDossierGenerating(true);
    try {
      const ffSource =
        openDossierModalRow ||
        ({
          service_vendu: service,
          client,
          region,
        } as FinancialSheetRow);
      const next = await generateDossierNumberForFf(ffSource);
      setGeneratedDossierNumber(next);
    } catch {
      setGeneratedDossierNumber('');
    } finally {
      setOpenDossierGenerating(false);
    }
  };
  const toPocOptionLabel = (row: Record<string, unknown>) => {
    const nom = String(row.nom_complet || row.name || '').trim();
    const email = String(row.email || '').trim();
    const contact = String(row.contact || '').trim();
    return [nom, email || contact].filter(Boolean).join(' - ');
  };
  const refreshOpenDossierPocOptionsFromRows = (rowsRaw: Array<Record<string, unknown>>) => {
    const mapped = rowsRaw
      .map((row) => toPocOptionLabel(row))
      .filter(Boolean)
      .map((label) => ({ label, value: label }));
    setOpenDossierPocOptions(mapped);
    setOpenDossierForm((prev) => ({
      ...prev,
      personneContact: mapped.some((it) => it.value === prev.personneContact) ? prev.personneContact : (mapped[0]?.value || ''),
    }));
  };
  const openOpenDossierPocModal = async () => {
    const clientName = parseClientNameFromCotation(openDossierForm.client).trim();
    if (!clientName) {
      void Swal.fire('Info', 'Client introuvable pour charger les POC.', 'info');
      return;
    }
    const { data: clientRows, error: clientError } = await supabase
      .from('clients')
      .select('id, nom')
      .ilike('nom', `%${clientName}%`)
      .limit(20);
    if (clientError) {
      void Swal.fire('Erreur', clientError.message, 'error');
      return;
    }
    const wanted = normalizeTextKey(clientName);
    const picked = ((clientRows || []) as Array<Record<string, unknown>>).find((row) => {
      const name = normalizeTextKey(row.nom);
      return name === wanted || name.includes(wanted) || wanted.includes(name);
    }) || ((clientRows || []) as Array<Record<string, unknown>>)[0];
    const clientId = Number(picked?.id || 0);
    if (!clientId) {
      void Swal.fire('Info', `Aucun client trouvé pour "${clientName}".`, 'info');
      return;
    }
    const clientNom = String(picked?.nom || clientName);
    const { data: pocs, error: pocError } = await supabase
      .from('client_poc')
      .select('*')
      .eq('id_client', clientId)
      .order('id', { ascending: false });
    if (pocError) {
      void Swal.fire('Erreur', pocError.message, 'error');
      return;
    }
    setOpenDossierPocClient({ id: clientId, nom: clientNom });
    setOpenDossierPocRows((pocs || []) as Array<Record<string, unknown>>);
    setOpenDossierPocSearch('');
    setOpenDossierEditingPoc(null);
    setOpenDossierPocForm({ nom_complet: '', email: '', contact: '', fonction: '' });
    setOpenDossierPocModalOpen(true);
  };
  const saveOpenDossierPoc = async () => {
    if (!openDossierPocClient) return;
    const nomComplet = String(openDossierPocForm.nom_complet || '').trim();
    if (!nomComplet) {
      void Swal.fire('Champ requis', 'Nom complet est obligatoire.', 'warning');
      return;
    }
    setOpenDossierPocSaving(true);
    const payload = {
      nom_complet: nomComplet,
      email: String(openDossierPocForm.email || '').trim() || null,
      contact: String(openDossierPocForm.contact || '').trim() || null,
      fonction: String(openDossierPocForm.fonction || '').trim() || null,
      id_client: openDossierPocClient.id,
    };
    const response = openDossierEditingPoc
      ? await supabase.from('client_poc').update(payload).eq('id', openDossierEditingPoc.id)
      : await supabase.from('client_poc').insert([payload]);
    if (response.error) {
      setOpenDossierPocSaving(false);
      void Swal.fire('Erreur', response.error.message, 'error');
      return;
    }
    const { data: pocs } = await supabase
      .from('client_poc')
      .select('*')
      .eq('id_client', openDossierPocClient.id)
      .order('id', { ascending: false });
    const nextRows = (pocs || []) as Array<Record<string, unknown>>;
    setOpenDossierPocRows(nextRows);
    refreshOpenDossierPocOptionsFromRows(nextRows);
    setOpenDossierEditingPoc(null);
    setOpenDossierPocForm({ nom_complet: '', email: '', contact: '', fonction: '' });
    setOpenDossierPocSaving(false);
  };
  const deleteOpenDossierPoc = async (row: Record<string, unknown>) => {
    if (!openDossierPocClient) return;
    const { error } = await supabase.from('client_poc').delete().eq('id', row.id);
    if (error) {
      void Swal.fire('Erreur', error.message, 'error');
      return;
    }
    const { data: pocs } = await supabase
      .from('client_poc')
      .select('*')
      .eq('id_client', openDossierPocClient.id)
      .order('id', { ascending: false });
    const nextRows = (pocs || []) as Array<Record<string, unknown>>;
    setOpenDossierPocRows(nextRows);
    refreshOpenDossierPocOptionsFromRows(nextRows);
  };
  const loadEligibleFinancialSheetsForDossier = async () => {
    setOpenDossierEligibleLoading(true);
    const { data: ffRows } = await supabase
      .from('fiche financière')
      .select('*')
      .order('id', { ascending: false })
      .limit(2000);
    const allFf = (ffRows || []) as FinancialSheetRow[];
    const cotationRefs = Array.from(
      new Set(
        allFf
          .map((row) => String(row.reference_source || '').trim())
          .filter(Boolean)
      )
    );
    const cotationByCode: Record<string, Record<string, unknown>> = {};
    if (cotationRefs.length > 0) {
      const { data: cotRows } = await supabase
        .from('cotation')
        .select('*')
        .in('code', cotationRefs);
      for (const cot of ((cotRows || []) as Array<Record<string, unknown>>)) {
        const code = String(cot.code || '').trim();
        if (code) cotationByCode[code] = cot;
      }
    }
    setOpenDossierEligibleRows(
      allFf.map((row) => {
        const linked = cotationByCode[String(row.reference_source || '').trim()];
        return {
          ...row,
          region: String(row.region || linked?.Region || linked?.region || ''),
          service_vendu: String(row.service_vendu || linked?.service_vendu || linked?.Service || ''),
          'mode de transport': String(row['mode de transport'] || linked?.['mode de transport'] || ''),
        };
      })
    );
    setOpenDossierEligibleLoading(false);
  };
  const saveOpenedDossier = async () => {
    const valid = openDossier2ModalOpen ? isOpenDossier2FormValid() : isOpenDossierFormValid();
    if (!openDossierModalRow || !valid) return;
    setSavingDossier(true);
    const dossierPayload: Record<string, unknown> = {
      'Numero dossier': generatedDossierNumber,
      'Numéro de grille': String(openDossierModalRow.code || ''),
      'Numéro cotation': openDossierForm.numCotation || openDossierModalRow.reference_source || null,
      'date ouverture dosser': openDossierForm.dateOuverture,
      'Date début estimé des opérations': openDossierForm.dateDebutEstime,
      ETA: openDossierForm.eta || null,
      ATA: openDossierForm.ata || null,
      'Scope of work': openDossierForm.scopeOfWork || null,
      'Mode de transport': openDossierForm.transportMode,
      Service: openDossierForm.service || openDossierModalRow.service_vendu || null,
      statut: 'En attente',
      'created at': new Date().toISOString(),
      'created by': String(agent?.email || '').trim().toLowerCase() || null,
      updated: new Date().toISOString(),
    };
    if (openDossier2ModalOpen) {
      dossierPayload.documentation = JSON.stringify(openDossier2Documentation);
      dossierPayload.suivi_douane = JSON.stringify({
        version: 2,
        meta: openDossier2Meta,
        form2: openDossier2ExtraValues,
        containers: openDossier2Containers,
        airCargo: openDossier2AirCargo,
        prededouanement: { ...defaultPrededouanement(), values: { ...openDossier2ExtraValues } },
        dedouanement: { values: openDossier2ExtraValues },
      });
    }
    const { error } = await supabase.from('dossier').insert(dossierPayload);
    setSavingDossier(false);
    if (error) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: error.message || 'Création dossier impossible' });
      return;
    }
    void Swal.fire({ icon: 'success', title: 'Succès', text: `Dossier ${generatedDossierNumber} créé.` });
    setOpenDossierModalOpen(false);
    setOpenDossier2ModalOpen(false);
    setOpenDossierModalRow(null);
    setGeneratedDossierNumber('');
    onMenuChange?.('dossiers-ouvert-file-attente');
  };
  const openEditModal = (row: FinancialSheetRow) => {
    setViewModalRow(row);
    setIsEditMode(true);
    setEditPayload({
      type_source: String(row.type_source || ''),
      po_number: String(row.po_number || ''),
      service_vendu: String(row.service_vendu || ''),
      gestionnaire_dossier: String(row.gestionnaire_dossier || ''),
      nature: String(row.nature || ''),
      instruction_facturation: String(row.instruction_facturation || ''),
    });
    setCollapseFinancial(false);
    setEditDeboursRows(parseFinancialLines(row.debours));
    setEditPrestationsRows(parseFinancialLines(row.prestations));
  };

  const saveEditedFinancialSheet = async () => {
    if (!viewModalRow || editSaving) return;
    const wasRejected = normalizeTextKey(viewModalRow.statut).includes('rejet');
    setEditSaving(true);
    const nextUpdate: Record<string, unknown> = {
      type_source: editPayload.type_source || null,
      po_number: editPayload.po_number || null,
      service_vendu: editPayload.service_vendu || null,
      gestionnaire_dossier: editPayload.gestionnaire_dossier || null,
      nature: editPayload.nature || null,
      instruction_facturation: editPayload.instruction_facturation || null,
      debours: editDeboursRows.map((line) => normalizeLineForSave(line)),
      prestations: editPrestationsRows.map((line) => normalizeLineForSave(line)),
      updated_at: new Date().toISOString(),
    };
    if (wasRejected) {
      nextUpdate.statut = getFinancialStatusFromSignatures(viewModalRow);
    }
    const { error } = await supabase
      .from('fiche financière')
      .update(nextUpdate)
      .eq('id', viewModalRow.id);
    setEditSaving(false);
    if (error) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: error.message || 'Mise à jour impossible' });
      return;
    }
    const mergedRow = { ...viewModalRow, ...nextUpdate };
    setRows((prev) => prev.map((row) => (row.id === viewModalRow.id ? mergedRow : row)));
    setViewModalRow((prev) => (prev && prev.id === viewModalRow.id ? mergedRow : prev));
    setPdfModalRow((prev) => (prev && prev.id === viewModalRow.id ? mergedRow : prev));
    setIsEditMode(false);
    void Swal.fire({ icon: 'success', title: 'Enregistré', text: 'Les modifications de la fiche financière ont été sauvegardées.' });
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const allValidated =
        hasValidationData(row.validation_commercial) &&
        hasValidationData(row.validation_operation) &&
        hasValidationData(row.validation_finances) &&
        hasValidationData(row.validation_dg);
      if (isValidationQueue && allValidated) return false;
      if (isOpeningQueue && !allValidated) return false;
      if (activeRegion !== 'Global' && normalizeRegion(row.region) !== activeRegion) return false;
      if (!q) return true;
      return [
        row.code,
        row.reference_source,
        row.client,
        row['Numéro cotation'],
        row['Numéro de grille'],
        row['Service'],
        row.statut,
      ]
        .map((value) => String(value || '').toLowerCase())
        .some((value) => value.includes(q));
    });
  }, [rows, isValidationQueue, isOpeningQueue, activeRegion, search]);

  const fmt = (value: number) =>
    value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const toNum2 = (value: unknown) => {
    const raw =
      typeof value === 'string'
        ? value.replace(/\s/g, '').replace(',', '.')
        : value;
    const n = Number(raw || 0);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n * 100) / 100;
  };
  const computeLineAmounts = (line: Record<string, unknown>) => {
    const qty = toNum2(line.qty);
    const up = toNum2(line.up);
    const upBuy = toNum2(line.upBuy);
    const hasVat = Boolean(line.hasVat);
    const totalHt = toNum2(qty * up);
    const vat = hasVat ? toNum2(totalHt * 0.16) : 0;
    const ttc = toNum2(totalHt + vat);
    const buy = toNum2(qty * upBuy);
    const vatBuy = hasVat ? toNum2(buy * 0.16) : 0;
    const ttcAchat = toNum2(buy + vatBuy);
    const marge = toNum2(ttc - ttcAchat);
    const margePct = ttc > 0 ? toNum2((marge / ttc) * 100) : 0;
    return { qty, up, upBuy, hasVat, totalHt, vat, ttc, buy, vatBuy, ttcAchat, marge, margePct };
  };
  const normalizeLineForSave = (line: Record<string, unknown>) => {
    const c = computeLineAmounts(line);
    return {
      ...line,
      qty: c.qty,
      up: c.up,
      upBuy: c.upBuy,
      hasVat: c.hasVat,
      totalHt: c.totalHt,
      vat: c.vat,
      ttc: c.ttc,
      buy: c.buy,
      vatBuy: c.vatBuy,
      marge: c.marge,
    };
  };

  const openPrintPreview = (row: FinancialSheetRow) => setPdfModalRow(row);
  const updateEditableLine = (
    type: 'debours' | 'prestations',
    index: number,
    key: string,
    value: string
  ) => {
    const setter = type === 'debours' ? setEditDeboursRows : setEditPrestationsRows;
    setter((prev) =>
      prev.map((line, i) => {
        if (i !== index) return line;
        return { ...line, [key]: value };
      })
    );
  };
  const applySuggestedLibelle = (type: 'debours' | 'prestations', index: number, designation: string) => {
    const normalized = normalizeTextKey(designation);
    const matched = libelleRows.find((row) => normalizeTextKey(row.charge || row.designation || '') === normalized);
    if (!matched) return;
    setSectionRows(type, (prev) =>
      prev.map((line, i) =>
        i === index
          ? {
              ...line,
              designation,
              uomSymbol: String(matched.uom || matched.uomSymbol || line.uomSymbol || line.unit || ''),
              unit: String(matched.uom || matched.uomSymbol || line.unit || ''),
              up: toNum2(matched.montant_vente || matched.up || line.up),
              upBuy: toNum2(matched.montant_achat || matched.upBuy || line.upBuy),
              hasVat: Boolean(matched.tva),
            }
          : line
      )
    );
  };
  const getSectionRows = (type: 'debours' | 'prestations') =>
    type === 'debours' ? editDeboursRows : editPrestationsRows;
  const setSectionRows = (
    type: 'debours' | 'prestations',
    updater: (rows: Array<Record<string, unknown>>) => Array<Record<string, unknown>>
  ) => {
    if (type === 'debours') {
      setEditDeboursRows((prev) => updater(prev));
      return;
    }
    setEditPrestationsRows((prev) => updater(prev));
  };
  const addNewLine = (type: 'debours' | 'prestations', category?: string) => {
    const rows = getSectionRows(type);
    const seed = rows[0] || {};
    const nextCategory = String(category || seed.category || 'Sans categorie');
    setSectionRows(type, (prev) => [
      ...prev,
      {
        category: nextCategory,
        designation: '',
        uomSymbol: String(seed.uomSymbol || seed.unit || ''),
        qty: 0,
        up: 0,
        totalHt: 0,
        vat: 0,
        ttc: 0,
        upBuy: 0,
        buy: 0,
        vatBuy: 0,
        marge: 0,
      },
    ]);
  };
  const removeLine = (type: 'debours' | 'prestations', index: number) =>
    setSectionRows(type, (prev) => prev.filter((_, i) => i !== index));
  const moveLine = (type: 'debours' | 'prestations', index: number, direction: 'up' | 'down') =>
    setSectionRows(type, (prev) => {
      const line = prev[index];
      if (!line) return prev;
      const category = String(line.category || 'Sans categorie');
      const sameCatIndices = prev
        .map((row, i) => (String(row.category || 'Sans categorie') === category ? i : -1))
        .filter((i) => i >= 0);
      const pos = sameCatIndices.indexOf(index);
      const targetPos = direction === 'up' ? pos - 1 : pos + 1;
      if (pos < 0 || targetPos < 0 || targetPos >= sameCatIndices.length) return prev;
      const targetIndex = sameCatIndices[targetPos];
      const next = [...prev];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  const suggestedDesignationOptions = useMemo(
    () => (editingLineModal ? getSuggestedLibellesByType(editingLineModal.type, editingLineModal.designation) : []),
    [editingLineModal, libelleRows, viewModalRow, editDeboursRows, editPrestationsRows]
  );
  function getSuggestedLibellesByType(type: 'debours' | 'prestations', currentDesignation?: string) {
    const modeKey = normalizeTextKey(viewModalRow?.['mode de transport'] || viewModalRow?.mode_transport || '');
    const mouvementKey = normalizeTextKey(viewModalRow?.mouvement || '');
    const serviceKey = normalizeTextKey(viewModalRow?.service_vendu || '');
    const categoryTypeNeed = type === 'debours' ? 'debours' : 'prestation';
    const options = libelleRows
      .filter((row) => {
        const rowMode = normalizeTextKey(row.mode_transport || row['mode de transport'] || '');
        const rowMouvement = normalizeTextKey(row.mouvement || '');
        const rowService = normalizeTextKey(row.service || row.service_vendu || '');
        const rowType = normalizeTextKey(row.type || row.category_type || '');
        const modeMatch = !modeKey || !rowMode || rowMode === modeKey || rowMode.includes(modeKey) || modeKey.includes(rowMode);
        const mouvementMatch =
          !mouvementKey ||
          !rowMouvement ||
          rowMouvement === mouvementKey ||
          rowMouvement.includes(mouvementKey) ||
          mouvementKey.includes(rowMouvement);
        const serviceMatch =
          !serviceKey ||
          !rowService ||
          rowService === serviceKey ||
          rowService.includes(serviceKey) ||
          serviceKey.includes(rowService);
        const typeMatch = !rowType || rowType.includes(categoryTypeNeed) || categoryTypeNeed.includes(rowType);
        return modeMatch && mouvementMatch && serviceMatch && typeMatch;
      })
      .map((row) => String(row.charge || row.designation || '').trim())
      .filter(Boolean);
    const existing = new Set(
      getSectionRows(type)
        .map((line) => normalizeTextKey(line.designation))
        .filter(Boolean)
    );
    if (currentDesignation) existing.delete(normalizeTextKey(currentDesignation));
    return Array.from(new Set(options)).filter((item) => !existing.has(normalizeTextKey(item)));
  }
  const suggestedDeboursOptions = useMemo(
    () => getSuggestedLibellesByType('debours'),
    [libelleRows, viewModalRow, editDeboursRows]
  );
  const suggestedPrestationsOptions = useMemo(
    () => getSuggestedLibellesByType('prestations'),
    [libelleRows, viewModalRow, editPrestationsRows]
  );

  type ValidationColumn = 'validation_commercial' | 'validation_operation' | 'validation_finances' | 'validation_dg';

  const persistValidation = async (column: ValidationColumn, permAction: string) => {
    if (!viewModalRow || !ffValidationUiAllowed(permAction)) return;
    if (hasValidationData(viewModalRow[column])) return;
    const payload = JSON.stringify({
      nom: String(agent?.Nom || '').trim(),
      email: String(agent?.email || '').trim().toLowerCase(),
      validated_at: new Date().toISOString(),
    });
    setValidationSaving(column);
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('fiche financière')
      .update({ [column]: payload, updated_at: now })
      .eq('id', viewModalRow.id);
    setValidationSaving(null);
    if (error) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: error.message || 'Validation impossible' });
      return;
    }
    setViewModalRow((prev) => (prev ? { ...prev, [column]: payload } : null));
    setRows((prev) => prev.map((r) => (r.id === viewModalRow.id ? { ...r, [column]: payload } : r)));
  };

  const rejectFinancialSheet = async () => {
    if (!viewModalRow || !ffActionAllowed('rejeter')) return;
    setRejectSidebarMode('new');
    setShowRejectSidebar(true);
  };

  const submitFinancialRejection = async () => {
    if (!viewModalRow) return;
    const nextReason = String(rejectReason || '').trim();
    if (!nextReason) {
      void Swal.fire({ icon: 'info', title: 'Info', text: 'Veuillez renseigner la raison du rejet.' });
      return;
    }
    setRejectSubmitting(true);
    const existing = parseRejectionHistory(viewModalRow.Rejet);
    const entry: RejectionHistoryEntry = {
      rejected_at: new Date().toISOString(),
      validator_email: String(agent?.email || '').trim().toLowerCase(),
      validator_name: String(agent?.Nom || agent?.email || '').trim(),
      reason: nextReason,
    };
    const nextRejet = JSON.stringify([...existing, entry]);
    const { error } = await supabase
      .from('fiche financière')
      .update({ Rejet: nextRejet, statut: 'Rejet', updated_at: new Date().toISOString() })
      .eq('id', viewModalRow.id);
    setRejectSubmitting(false);
    if (error) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: error.message || 'Rejet impossible' });
      return;
    }
    setViewModalRow((prev) => (prev ? { ...prev, Rejet: nextRejet, statut: 'Rejet' } : prev));
    setRows((prev) => prev.map((r) => (r.id === viewModalRow.id ? { ...r, Rejet: nextRejet, statut: 'Rejet' } : r)));
    setRejectReason('');
    setRejectSidebarMode('history');
    void Swal.fire({ icon: 'success', title: 'Succès', text: 'Rejet enregistré.' });
  };

  const modalDebours = useMemo(
    () => (isEditMode ? editDeboursRows : parseFinancialLines(viewModalRow?.debours)),
    [isEditMode, editDeboursRows, viewModalRow]
  );
  const modalPrestations = useMemo(
    () => (isEditMode ? editPrestationsRows : parseFinancialLines(viewModalRow?.prestations)),
    [isEditMode, editPrestationsRows, viewModalRow]
  );
  const modalRecapSummary = useMemo(() => {
    const debours = modalDebours;
    const prestations = modalPrestations;
    const totalDeboursAchat = debours.reduce((sum, item) => sum + computeLineAmounts(item).ttcAchat, 0);
    const totalDeboursVente = debours.reduce((sum, item) => sum + computeLineAmounts(item).ttc, 0);
    const margeDebours = totalDeboursVente - totalDeboursAchat;
    const totalPrestations = prestations.reduce((sum, item) => sum + computeLineAmounts(item).ttc, 0);
    const totalTva = [...debours, ...prestations].reduce((sum, item) => sum + computeLineAmounts(item).vat, 0);
    const margeGlobale = [...debours, ...prestations].reduce((sum, item) => sum + computeLineAmounts(item).marge, 0);
    const totalAFacturer = totalDeboursVente + totalPrestations;
    const margePct = totalAFacturer > 0 ? (margeGlobale / totalAFacturer) * 100 : 0;
    return {
      totalDeboursAchat,
      totalDeboursVente,
      margeDebours,
      totalPrestations,
      totalTva,
      margeGlobale,
      totalAFacturer,
      margePct,
    };
  }, [modalDebours, modalPrestations]);
  const financialDetailRows = useMemo(() => {
    if (!viewModalRow) return [] as Array<{ key: string; value: string; label?: string }>;
    const excludedKeys = new Set([
      'id',
      'debours',
      'prestations',
      'updated_at',
      'hasfile',
      'statut',
      'note',
      'instruction_facturation',
      'calculcbm',
      'notecalculcbm',
      'Rejet',
      'rejet',
      ...FINANCIAL_DETAIL_VALIDATION_KEYS,
    ]);
    const baseRows = Object.entries(viewModalRow)
      .filter(([key]) => !excludedKeys.has(key))
      .map(([key, value]) => {
        if (key === 'created_at') return { key, value: formatDateTimeFr(value) };
        if (key === 'gestionnaire_dossier') {
          const email = String(value || '').trim().toLowerCase();
          return { key, value: email ? (agentNameByEmail[email] || String(value || '-')) : '-' };
        }
        if (key === 'po_number') return { key, value: String(value || '-').trim() || '-' };
        return { key, value: toFieldValue(value) };
      });
    const validationRows = (
      ['validation_commercial', 'validation_operation', 'validation_finances', 'validation_dg'] as const
    ).map((vk) => ({
      key: vk,
      label: FINANCIAL_PANEL_VALIDATION_LABELS[vk],
      value: formatValidationDetailPanel(viewModalRow[vk], agentNameByEmail),
    }));
    const statutLabel = getFinancialStatus(viewModalRow);
    const statutRow = {
      key: 'statut_validation_ff',
      label: 'Statut',
      value: statutLabel,
    };
    return [...baseRows, ...validationRows, statutRow];
  }, [viewModalRow, agentNameByEmail]);
  const cotationDetailRows = useMemo(() => {
    if (!viewModalRow) return [] as Array<{ key: string; value: string }>;
    const linked = linkedCotationByFfId[viewModalRow.id];
    if (!linked) return [];
    const excludedKeys = new Set([
      'id',
      'client',
      'deadline',
      'validation_operation',
      'created_at',
      'updated_at',
      'headers',
      'debours',
      'prestations',
      'hasfile',
      'notecalculcbm',
      'rejet',
      'note',
      'instruction_facturation',
      'calculcbm',
    ]);
    return Object.entries(linked)
      .filter(([key]) => !excludedKeys.has(normalizeTextKey(key)))
      .map(([key, value]) => {
        if (key === 'validation_commercial') return { key: 'validation_1', value: formatValidationDetailPanel(value, agentNameByEmail) };
        if (key === 'validation_dg') return { key: 'validation_2', value: formatValidationDetailPanel(value, agentNameByEmail) };
        if (key === 'gestionnaire_cotation') {
          const email = String(value || '').trim().toLowerCase();
          return { key, value: email ? (agentNameByEmail[email] || String(value || '-')) : '-' };
        }
        return { key, value: toFieldValue(value) };
      });
  }, [viewModalRow, linkedCotationByFfId, agentNameByEmail]);
  const sensitiveBadgeByField = (fieldKey: string, value: string) => {
    const key = normalizeTextKey(fieldKey);
    if (!value || value === '-') return null;
    if (key === 'code') {
      return <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-200 border border-rose-400/40">{value}</span>;
    }
    if (key.includes('region')) {
      return <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">{value}</span>;
    }
    if (key.includes('statut')) {
      return <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/40">{value}</span>;
    }
    if (key.includes('mode de transport') || key.includes('mode de transport')) {
      return <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/20 text-violet-200 border border-violet-400/40">{value}</span>;
    }
    return null;
  };
  const renderDetailValue = (fieldKey: string, value: string) => {
    if (fieldKey === 'statut_validation_ff') {
      const complete = value === 'Validation complète';
      return (
        <span
          className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
            complete
              ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/45'
              : 'bg-amber-500/15 text-amber-100 border-amber-400/40'
          }`}
        >
          {value}
        </span>
      );
    }
    if (FINANCIAL_DETAIL_VALIDATION_KEYS.has(fieldKey) || fieldKey === 'validation_1' || fieldKey === 'validation_2') {
      return <div className="text-slate-200 whitespace-pre-line leading-relaxed text-[10px]">{value}</div>;
    }
    const badge = sensitiveBadgeByField(fieldKey, value);
    if (badge) return badge;
    const jsonFormatted = tryFormatJson(value);
    if (jsonFormatted) {
      return (
        <pre className="whitespace-pre-wrap break-words rounded bg-slate-900/70 border border-slate-700 px-2 py-1 text-[10px] text-emerald-200">
          {jsonFormatted}
        </pre>
      );
    }
    return <span>{value}</span>;
  };
  const deboursTotals = useMemo(
    () =>
      modalDebours.reduce(
        (acc, line) => {
          const c = computeLineAmounts(line);
          acc.qty += c.qty;
          acc.ttc += c.ttc;
          acc.buy += c.buy;
          acc.vatBuy += c.vatBuy;
          acc.ttcAchat += c.ttcAchat;
          acc.marge += c.marge;
          return acc;
        },
        { qty: 0, ttc: 0, buy: 0, vatBuy: 0, ttcAchat: 0, marge: 0 }
      ),
    [modalDebours]
  );
  const prestationTotals = useMemo(
    () =>
      modalPrestations.reduce(
        (acc, line) => {
          const c = computeLineAmounts(line);
          acc.qty += c.qty;
          acc.ttc += c.ttc;
          acc.buy += c.buy;
          acc.vatBuy += c.vatBuy;
          acc.ttcAchat += c.ttcAchat;
          acc.marge += c.marge;
          return acc;
        },
        { qty: 0, ttc: 0, buy: 0, vatBuy: 0, ttcAchat: 0, marge: 0 }
      ),
    [modalPrestations]
  );

  if (isNouveauDossierPicker) {
    return (
      <>
        <NouveauDossierPage onOpenOuverture={(service) => void openDossierFromService(service)} />
        {openDossier2ModalOpen && (
          <OpenDossier2Modal
            generatingNumber={openDossierGenerating}
            dossierNumber={generatedDossierNumber}
            ffInput={openDossierFfInput}
            ffLoading={openDossierEligibleLoading}
            ffSuggestionsOpen={openDossierSuggestionsOpen}
            ffSuggestions={openDossierFilteredSuggestions}
            eligibleCount={openDossierEligibleForPicker.length}
            hasSelectedFf={Boolean(openDossierModalRow)}
            selectedFfRow={openDossierModalRow as Record<string, unknown> | null}
            ffOptional={openDossierFfOptional}
            lockedServiceCode={openDossierServiceFilter?.code}
            meta={openDossier2Meta}
            form={{
              dateOuverture: openDossierForm.dateOuverture,
              dateDebutEstime: openDossierForm.dateDebutEstime,
              eta: openDossierForm.eta,
              ata: openDossierForm.ata,
              transportMode: openDossierForm.transportMode,
              scopeOfWork: openDossierForm.scopeOfWork,
              volume: openDossierForm.volume,
              client: openDossierForm.client,
              personneContact: openDossierForm.personneContact,
              numCotation: openDossierForm.numCotation,
              service: openDossierForm.service,
            }}
            extraValues={openDossier2ExtraValues}
            containers={openDossier2Containers}
            airCargo={openDossier2AirCargo}
            documentationItems={openDossier2Documentation}
            montantVente={openDossier2Totals.totalAFacturer}
            montantAchat={openDossier2Totals.totalDeboursAchat}
            montantMarge={openDossier2Totals.marge}
            pocOptions={openDossierPocOptions}
            saving={savingDossier}
            canSubmit={isOpenDossier2FormValid()}
            serviceBadgeClass={serviceBadgeClass}
            onClose={resetOpenDossier2Modal}
            onMetaChange={(patch) => {
              setOpenDossier2Meta((prev) => ({ ...prev, ...patch }));
              if (patch.mode) {
                const label =
                  patch.mode === 'MARITIME'
                    ? 'Maritime'
                    : patch.mode === 'AIR'
                      ? 'Aérien'
                      : patch.mode === 'ROUTE'
                        ? 'Routier'
                        : patch.mode === 'FLUVIAL'
                          ? 'Fluvial'
                          : '';
                if (label) {
                  setOpenDossierForm((prev) => ({ ...prev, transportMode: label }));
                }
              }
            }}
            onFfInputChange={(value) => {
              setOpenDossierFfInput(value);
              setOpenDossierSuggestionsOpen(true);
              if (!value.trim()) clearOpenDossierFfLinkedFields();
            }}
            onFfFocus={() => setOpenDossierSuggestionsOpen(true)}
            onSelectFf={(row) => {
              setOpenDossierFfInput(String(row.code || '').trim());
              void openDossierFromFinancialSheet(row as FinancialSheetRow, 'v2');
            }}
            onFormChange={(patch) => setOpenDossierForm((prev) => ({ ...prev, ...patch }))}
            onExtraChange={(key, value) => setOpenDossier2ExtraValues((prev) => ({ ...prev, [key]: value }))}
            onContainersChange={setOpenDossier2Containers}
            onAirCargoChange={setOpenDossier2AirCargo}
            onDocumentationChange={setOpenDossier2Documentation}
            onAddPoc={() => void openOpenDossierPocModal()}
            onGenerateDossierNumber={() => void generateOpenDossierNumber()}
            onSubmit={() => void saveOpenedDossier()}
          />
        )}
      </>
    );
  }

  return (
    <div className="border border-slate-200 bg-white rounded-lg p-3 space-y-3">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-2xl font-semibold">{isOpenedWaitingQueue ? "File d'attente dossier" : 'Fiches Financières'}</div>
          <div className="text-xs text-slate-500">{filteredRows.length} {isOpenedWaitingQueue ? 'dossier(s)' : 'fiche(s)'}</div>
        </div>
        <div className="flex items-center gap-2">
          {isOpenedWaitingQueue && (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded text-white bg-gradient-to-r from-indigo-700 to-blue-600 hover:from-indigo-600 hover:to-blue-500 transition-all"
              onClick={() => {
                setOpenDossierModalOpen(true);
                setOpenDossierModalRow(null);
                setGeneratedDossierNumber('');
              }}
            >
              <Plus size={12} />
              Nouveau dossier
            </button>
          )}
          {!isOpenedWaitingQueue && <div className="text-xs px-2 py-1 rounded border border-slate-200 bg-slate-50">{title}</div>}
        </div>
      </div>
      <DossierTabBar>
        {regions.map((region) => (
          <DossierTabButton key={region} active={activeRegion === region} size="md" onClick={() => setActiveRegion(region)}>
            {region}
          </DossierTabButton>
        ))}
      </DossierTabBar>
      <div className="grid grid-cols-1 md:grid-cols-6 gap-2 text-xs">
        <input
          className="border border-slate-200 rounded px-2 py-1.5 md:col-span-6"
          placeholder="N° FF, N° dossier, client..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <div className="border border-slate-200 rounded overflow-x-auto overflow-y-visible">
        <table className="w-full table-fixed text-xs">
          <thead className="bg-slate-50">
            <tr>
              {isOpenedWaitingQueue ? (
                <>
                  <th className="px-2 py-2 pr-6 text-left whitespace-nowrap w-1">N°</th>
                  <th className="px-2 py-2 pl-4 text-left">Date ouverture</th>
                  <th className="px-2 py-2 text-left">N° dossier</th>
                  <th className="px-2 py-2 text-left">N°FF</th>
                  <th className="px-2 py-2 text-left">N° cotation</th>
                  <th className="px-2 py-2 text-left">Service</th>
                  <th className="px-2 py-2 text-left">ETA</th>
                  <th className="px-2 py-2 text-left">ATA</th>
                  <th className="px-2 py-2 text-left">Client</th>
                  <th className="px-2 py-2 text-left">Statut</th>
                </>
              ) : (
                <>
                  <th className="px-2 py-2 text-left w-[12%]">N° FF</th>
                  <th className="px-2 py-2 text-left">Client</th>
                  <th className="px-2 py-2 text-right">Total à facturer</th>
                  <th className="px-2 py-2 text-right">Total débours achat</th>
                  <th className="px-2 py-2 text-right">Marge</th>
                  <th className="px-2 py-2 text-left">Date</th>
                  <th className="px-2 py-2 text-left">Région</th>
                  <th className="px-2 py-2 text-left">Statut Val.</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={isOpenedWaitingQueue ? 10 : 8} className="px-2 py-4 text-center text-slate-500">Chargement...</td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={isOpenedWaitingQueue ? 10 : 8} className="px-2 py-4 text-center text-slate-500">Aucune fiche trouvée.</td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const totals = getFinancialTotals(row);
                const status = isOpenedWaitingQueue ? String(row.statut || 'En attente') : getFinancialStatus(row);
                const tone =
                  normalizeTextKey(status).includes('rejet')
                    ? 'danger'
                    : status === 'Validation complète'
                      ? 'neutral'
                      : 'warning';
                return (
                  <tr
                    key={row.id}
                    className="border-t border-slate-200 transition-transform duration-150 hover:scale-[1.01] hover:bg-slate-50"
                    onContextMenu={(event) => {
                      event.preventDefault();
                      setContextMenu({ row, x: event.clientX, y: event.clientY });
                    }}
                  >
                    {isOpenedWaitingQueue ? (
                      <>
                        <td className="px-2 py-2 pr-6 whitespace-nowrap">{row.id}</td>
                        <td className="px-2 py-2 pl-4">{formatDateFr(row['date ouverture dosser'] || row.created_at || '-')}</td>
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-medium hover:bg-rose-200 transition-colors text-left"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDossierPreviewRow(row);
                            }}
                          >
                            {String(row.code || '-')}
                          </button>
                        </td>
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            className="text-indigo-700 hover:underline"
                            onClick={() => {
                              const linked = linkedFfByDossierId[Number(row.ID || row.id)] || null;
                              if (!linked) {
                                void Swal.fire({ icon: 'info', title: 'Info', text: 'Aucune fiche financière liée trouvée.' });
                                return;
                              }
                              setIsEditMode(false);
                              setViewModalRow(linked);
                            }}
                          >
                            {String(row['Numéro de grille'] || row.reference_source || '-')}
                          </button>
                        </td>
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            className="text-indigo-700 hover:underline"
                            onClick={() => {
                              void openQueueCotationPreview(row['Numéro cotation']);
                            }}
                          >
                            {String(row['Numéro cotation'] || '-')}
                          </button>
                        </td>
                        <td className="px-2 py-2">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${serviceBadgeClass(row['Service'] || row.service_vendu)}`}>
                            {String(row['Service'] || row.service_vendu || '-')}
                          </span>
                        </td>
                        <td className="px-2 py-2">{formatDateFr(row.ETA)}</td>
                        <td className="px-2 py-2">{formatDateFr(row.ATA)}</td>
                        <td className="px-2 py-2">{String(row.client || '-')}</td>
                        <td className="px-2 py-2">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${statutBadgeClass(row.statut)}`}>
                            {String(row.statut || 'En attente')}
                          </span>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-2 py-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-medium hover:bg-rose-200 transition-colors text-left"
                              onClick={(event) => {
                                event.stopPropagation();
                                setIsEditMode(false);
                                setViewModalRow(row);
                              }}
                            >
                              {row.code || '-'}
                            </button>
                            {isOpeningQueue && openedDossierByFfCode[String(row.code || '').trim()] && (
                              <div className="relative group">
                                <button type="button" className="inline-flex items-center justify-center p-1 rounded text-indigo-700 hover:bg-indigo-100">
                                  <FolderOpen size={14} />
                                </button>
                                <div className="absolute left-1/2 bottom-full z-[120] mb-1 hidden -translate-x-1/2 rounded border border-slate-200 bg-white p-2 text-[10px] shadow-lg group-hover:block min-w-[180px]">
                                  <div className="font-semibold text-slate-700 mb-1">Dossier: {openedDossierByFfCode[String(row.code || '').trim()]?.numero || '-'}</div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-1.5 py-1 text-slate-700 hover:bg-slate-50"
                                      onClick={async () => {
                                        const numero = openedDossierByFfCode[String(row.code || '').trim()]?.numero || '';
                                        await navigator.clipboard.writeText(numero);
                                      }}
                                    >
                                      <Copy size={12} />
                                      Copier
                                    </button>
                                    <button
                                      type="button"
                                      className="inline-flex items-center gap-1 rounded border border-indigo-300 px-1.5 py-1 text-indigo-700 hover:bg-indigo-50"
                                      onClick={() => void openOpenedDossierFromQueue(openedDossierByFfCode[String(row.code || '').trim()]?.id || 0)}
                                    >
                                      <ExternalLink size={12} />
                                      Ouvrir
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                            <button
                              type="button"
                              className="inline-flex items-center justify-center p-1 rounded hover:bg-slate-200"
                              onClick={(event) => {
                                event.stopPropagation();
                                setContextMenu({ row, x: event.clientX, y: event.clientY });
                              }}
                            >
                              <MoreVertical size={14} />
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-2">{row.client || '-'}</td>
                        <td className="px-2 py-2 text-right text-emerald-700 font-semibold">{fmt(totals.totalAFacturer)} USD</td>
                        <td className="px-2 py-2 text-right">{fmt(totals.totalDeboursAchat)} USD</td>
                        <td className={`px-2 py-2 text-right font-semibold ${totals.marge >= 0 ? 'text-blue-700' : 'text-rose-700'}`}>{fmt(totals.marge)} USD</td>
                        <td className="px-2 py-2">{row.created_at ? new Date(row.created_at).toLocaleDateString('fr-FR') : '-'}</td>
                        <td className="px-2 py-2">{normalizeRegion(row.region)}</td>
                        <td className="px-2 py-2">{statusBadge(status, tone)}</td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed z-[90] min-w-56 rounded-lg border border-slate-200 bg-white shadow-xl origin-top-left animate-in fade-in zoom-in-95"
          style={{ top: contextMenu.y, left: contextMenu.x }}
        >
          {isOpenedWaitingQueue ? (
            <>
              <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200">
                <div className="w-1.5 h-8 rounded bg-indigo-300" />
                <div>
                  <div className="text-xs text-slate-500">Dossier</div>
                  <div className="text-sm font-semibold text-slate-800">{contextMenu.row.code || 'Sans numéro'}</div>
                </div>
              </div>
              <div className="p-1">
                <button
                  type="button"
                  className="group relative w-full px-3 py-2 text-left text-sm text-emerald-800 transition-all duration-200 hover:bg-emerald-50"
                  onClick={() => {
                    setDossierPreviewRow(contextMenu.row);
                    setContextMenu(null);
                  }}
                >
                  <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-emerald-400"></span>
                  <span className="flex items-center gap-2"><FolderOpen size={14} />Aperçu dossier</span>
                </button>
                <button
                  type="button"
                  className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100"
                  onClick={() => {
                    openDossierCrudModal('read', contextMenu.row);
                    setContextMenu(null);
                  }}
                >
                  <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
                  <span className="flex items-center gap-2"><Eye size={14} />Ouvrir le dossier</span>
                </button>
                <button
                  type="button"
                  className="group relative w-full px-3 py-2 text-left text-sm text-blue-700 transition-all duration-200 hover:bg-blue-50"
                  onClick={() => {
                    openDossierCrudModal('edit', contextMenu.row);
                    setContextMenu(null);
                  }}
                >
                  <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-blue-300"></span>
                  <span className="flex items-center gap-2"><Pencil size={14} />Modifier</span>
                </button>
                <button
                  type="button"
                  className="group relative w-full px-3 py-2 text-left text-sm text-rose-700 transition-all duration-200 hover:bg-rose-50"
                  onClick={async () => {
                    await deleteOpenedDossier(contextMenu.row);
                    setContextMenu(null);
                  }}
                >
                  <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-rose-300"></span>
                  <span className="flex items-center gap-2"><Trash2 size={14} />Supprimer</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200">
                <div className="w-1.5 h-8 rounded bg-slate-300" />
                <div>
                  <div className="text-xs text-slate-500">Fiche financière</div>
                  <div className="text-sm font-semibold text-slate-800">{contextMenu.row.code || 'Sans référence'}</div>
                </div>
              </div>
              <div className="p-1">
                <button
                  type="button"
                  className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100 hover:scale-[1.02]"
                  onClick={() => {
                    setIsEditMode(false);
                    setViewModalRow(contextMenu.row);
                    setContextMenu(null);
                  }}
                >
                  <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
                  <span className="flex items-center gap-2"><Eye size={14} />Voir</span>
                </button>
                {ffActionAllowed('ouvrir_dossier') && isOpeningQueue && (() => {
                  const ffCode = String(contextMenu.row.code || '').trim();
                  const linked = openedDossierByFfCode[ffCode];
                  if (linked?.id) {
                    return (
                      <button
                        type="button"
                        className="group relative w-full px-3 py-2 text-left text-sm text-indigo-800 transition-all duration-200 hover:bg-indigo-50 hover:scale-[1.02]"
                        onClick={() => {
                          setContextMenu(null);
                          void openOpenedDossierFromQueue(linked.id);
                        }}
                      >
                        <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-indigo-400"></span>
                        <span className="flex items-center gap-2">
                          <FolderOpen size={14} />
                          Ouvrir le dossier en file d&apos;attente
                        </span>
                      </button>
                    );
                  }
                  return (
                    <button
                      type="button"
                      className="group relative w-full px-3 py-2 text-left text-sm text-violet-800 transition-all duration-200 hover:bg-violet-50 hover:scale-[1.02]"
                      onClick={() => {
                        setContextMenu(null);
                        void openDossierFromFinancialSheet(contextMenu.row, 'v2');
                      }}
                    >
                      <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-violet-400"></span>
                      <span className="flex items-center gap-2">
                        <FolderOpen size={14} />
                        Ouverture dossier
                      </span>
                    </button>
                  );
                })()}
                {ffActionAllowed('modifier') && (
                  <button
                    type="button"
                    className="group relative w-full px-3 py-2 text-left text-sm text-blue-700 transition-all duration-200 hover:bg-blue-50 hover:scale-[1.02]"
                    onClick={() => {
                      openEditModal(contextMenu.row);
                      setContextMenu(null);
                    }}
                  >
                    <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-blue-300"></span>
                    <span className="flex items-center gap-2"><Pencil size={14} />Modifier</span>
                  </button>
                )}
                {ffActionAllowed('imprimer') && (
                  <button
                    type="button"
                    className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:bg-slate-100 hover:scale-[1.02]"
                    onClick={() => {
                      openPrintPreview(contextMenu.row);
                      setContextMenu(null);
                    }}
                  >
                    <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-300"></span>
                    <span className="flex items-center gap-2"><Printer size={14} />Imprimer</span>
                  </button>
                )}
                {ffActionAllowed('supprimer') && (
                  <button
                    type="button"
                    className="group relative w-full px-3 py-2 text-left text-sm text-rose-700 transition-all duration-200 hover:bg-rose-50 hover:scale-[1.02]"
                    onClick={async () => {
                      await deleteRow(contextMenu.row);
                      setContextMenu(null);
                    }}
                  >
                    <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-rose-300"></span>
                    <span className="flex items-center gap-2"><Trash2 size={14} />Supprimer</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      <DossierPreviewModal
        isOpen={Boolean(dossierPreviewRow)}
        dossierRow={dossierPreviewRow}
        onClose={() => setDossierPreviewRow(null)}
        onRefresh={() => void loadRows()}
      />
      {queueCotationPreviewLoading && (
        <div className="fixed inset-0 z-[160] bg-black/35 flex items-center justify-center">
          <div className="rounded bg-white border border-slate-200 px-3 py-2 text-xs text-slate-700">Chargement cotation...</div>
        </div>
      )}
      {queueCotationDocPreview && (
        <div className="fixed inset-0 z-[170] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-6xl h-[88vh] bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col">
            <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-semibold truncate">{queueCotationDocPreview.name}</div>
              <button
                type="button"
                onClick={() => setQueueCotationDocPreview(null)}
                className="px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50"
              >
                Fermer
              </button>
            </div>
            <iframe src={queueCotationDocPreview.url} title={queueCotationDocPreview.name} className="w-full flex-1" />
          </div>
        </div>
      )}
      <CotationPreviewModal
        isOpen={Boolean(queueCotationPreviewRow)}
        mode="view"
        isEditMode={false}
        row={queueCotationPreviewRow as unknown as {
          code?: string;
          client?: string;
          Scope?: string;
          scope?: string;
        } | null}
        documents={parseStoredFilePaths(queueCotationPreviewRow?.hasfile)}
        clientAddress={String(queueCotationPreviewRow?.adresse || queueCotationPreviewRow?.address || '')}
        pocOptions={[]}
        selectedPocId={null}
        noteSections={queueCotationNoteSections}
        cargoHeaders={queueCotationHeaders}
        quotationDetails={queueCotationQuotationDetails as Array<{
          category: string;
          designation: string;
          unit: string;
          qty: number;
          up: number;
          totalHt: number;
          vat: number;
          ttc: number;
          upBuy: number;
          buy: number;
          vatBuy: number;
          marge: number;
          hasVat: boolean;
        }>}
        onOpenDocumentViewer={(filePath) => openQueueCotationDocument(filePath)}
        getPreparedByLabel={(value?: string) => {
          const email = String(value || '').trim().toLowerCase();
          if (!email) return '-';
          return agentNameByEmail[email] || String(value || '-');
        }}
        onClose={() => {
          setQueueCotationPreviewRow(null);
          setQueueCotationRejectHistoryOpen(false);
        }}
        onSelectPoc={() => {}}
        canUpdateCotation={false}
        canSubmitCotation={!normalizeTextKey(queueCotationPreviewRow?.statut).includes('gagne')}
        canDuplicateCotation={false}
        canValidateCotation={false}
        showPrimaryCotationActions
        showWonAction={false}
        showRejectAction={false}
        canShowRejectHistory={Boolean(String(queueCotationPreviewRow?.rejet || '').trim())}
        onOpenRejectHistory={() => setQueueCotationRejectHistoryOpen(true)}
      />
      {queueCotationRejectHistoryOpen && queueCotationPreviewRow && (
        <aside className="fixed right-0 top-0 z-[165] h-full w-full max-w-sm border-l border-slate-700 bg-slate-950/95 text-slate-100 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
            <h3 className="text-sm font-semibold">Historique des rejets</h3>
            <button
              type="button"
              onClick={() => setQueueCotationRejectHistoryOpen(false)}
              className="rounded p-1 hover:bg-slate-800"
            >
              <X size={15} />
            </button>
          </div>
          <div className="space-y-2 overflow-y-auto px-4 py-3 text-xs">
            {parseRejectionHistory(queueCotationPreviewRow.rejet).length === 0 ? (
              <div className="rounded border border-slate-700 bg-slate-900/70 px-3 py-2 text-slate-300">Aucun rejet enregistré.</div>
            ) : (
              parseRejectionHistory(queueCotationPreviewRow.rejet)
                .slice()
                .reverse()
                .map((entry, idx) => (
                  <div key={`queue-rej-${idx}`} className="rounded border border-slate-700 bg-slate-900/70 px-3 py-2">
                    <div className="text-[10px] text-slate-300">
                      {formatDateTimeFr(entry.rejected_at)} - {entry.validator_name || entry.validator_email || 'N/A'}
                    </div>
                    <div className="mt-1 whitespace-pre-wrap text-slate-100">{entry.reason || '-'}</div>
                  </div>
                ))
            )}
          </div>
        </aside>
      )}
      {dossierCrudModal && (
        <div className="fixed inset-0 z-[120] bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-xl border border-slate-300 bg-white">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-900">
                {dossierCrudModal.mode === 'create' ? 'Créer dossier' : dossierCrudModal.mode === 'edit' ? 'Modifier dossier' : 'Détail dossier'}
              </div>
              <button type="button" className="rounded p-1 hover:bg-slate-100" onClick={() => setDossierCrudModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">DATE OUVERTURE</span>
                <input type="date" className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.dateOuverture} onChange={(e) => setDossierCrudForm((p) => ({ ...p, dateOuverture: e.target.value }))} disabled={dossierCrudModal.mode === 'read'} />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">N° DOSSIER</span>
                <input className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.numeroDossier} onChange={(e) => setDossierCrudForm((p) => ({ ...p, numeroDossier: e.target.value }))} disabled={dossierCrudModal.mode === 'read'} />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">N° GRILLE</span>
                <input className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.numeroGrille} onChange={(e) => setDossierCrudForm((p) => ({ ...p, numeroGrille: e.target.value }))} disabled={dossierCrudModal.mode === 'read'} />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">N° COTATION</span>
                <input className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.numeroCotation} onChange={(e) => setDossierCrudForm((p) => ({ ...p, numeroCotation: e.target.value }))} disabled={dossierCrudModal.mode === 'read'} />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">SERVICE</span>
                <input className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.service} onChange={(e) => setDossierCrudForm((p) => ({ ...p, service: e.target.value }))} disabled={dossierCrudModal.mode === 'read'} />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">CLIENT</span>
                <input className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.client} onChange={(e) => setDossierCrudForm((p) => ({ ...p, client: e.target.value }))} disabled={dossierCrudModal.mode === 'read'} />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">ETA</span>
                <input type="date" className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.eta} onChange={(e) => setDossierCrudForm((p) => ({ ...p, eta: e.target.value }))} disabled={dossierCrudModal.mode === 'read'} />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">ATA</span>
                <input type="date" className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.ata} onChange={(e) => setDossierCrudForm((p) => ({ ...p, ata: e.target.value }))} disabled={dossierCrudModal.mode === 'read'} />
              </label>
              <label className="space-y-1 md:col-span-2">
                <span className="font-semibold text-slate-700">STATUT</span>
                <select className="w-full border border-slate-300 rounded px-2 py-2" value={dossierCrudForm.statut} onChange={(e) => setDossierCrudForm((p) => ({ ...p, statut: e.target.value }))} disabled={dossierCrudModal.mode === 'read'}>
                  <option value="En attente">En attente</option>
                  <option value="A livrer">A livrer</option>
                  <option value="A facturer">A facturer</option>
                  <option value="Clôturé">Clôturé</option>
                </select>
              </label>
            </div>
            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-end gap-2">
              <button type="button" className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50" onClick={() => setDossierCrudModal(null)}>
                Fermer
              </button>
              {dossierCrudModal.mode !== 'read' && (
                <button type="button" className="px-3 py-1.5 rounded bg-indigo-700 text-white hover:bg-indigo-600 disabled:opacity-60" onClick={() => void saveDossierCrud()} disabled={dossierCrudSaving}>
                  {dossierCrudSaving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {viewModalRow && (
        <div className="fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-0">
          <div className="w-screen h-screen min-h-0 bg-white border border-slate-700 overflow-hidden flex flex-col rounded-none">
            <div className="px-4 py-3 border-b border-slate-700 bg-slate-900 text-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">Détail fiche financière {viewModalRow.code || '-'}</div>
                <div className="text-xs text-slate-300 truncate">{viewModalRow.reference_source || '-'}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {ffActionAllowed('modifier') && (
                  <button
                    type="button"
                    onClick={() => openEditModal(viewModalRow)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-600 transition-colors"
                  >
                    <Pencil size={14} />
                    {isEditMode ? 'Edition en cours' : 'Modifier'}
                  </button>
                )}
                {ffActionAllowed('rejeter') && !normalizeTextKey(viewModalRow.statut).includes('rejet') && (
                  <button
                    type="button"
                    onClick={() => void rejectFinancialSheet()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-700 text-white hover:bg-rose-600 transition-colors"
                  >
                    <Ban size={14} />
                    Rejeter
                  </button>
                )}
                {parseRejectionHistory(viewModalRow?.Rejet).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRejectSidebarMode('history');
                      setShowRejectSidebar(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-500 transition-colors"
                  >
                    Historique rejets
                  </button>
                )}
                {ffActionAllowed('imprimer') && (
                  <button
                    type="button"
                    onClick={() => openPrintPreview(viewModalRow)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-700 text-white hover:bg-slate-600 transition-colors"
                  >
                    <Printer size={14} />
                    Imprimer
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsEditMode(false);
                    setShowRejectSidebar(false);
                    setViewModalRow(null);
                  }}
                  className="p-1.5 rounded hover:bg-slate-800"
                  aria-label="Fermer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-[20%_80%] min-h-0">
              <div className="border-r border-slate-700 overflow-y-auto p-3 text-xs space-y-3 bg-slate-900 text-slate-100">
                <div>
                  <button
                    type="button"
                    onClick={() => setCollapseFinancial((prev) => !prev)}
                    className="w-full flex items-center justify-between font-semibold mb-1 px-2 py-1.5 rounded border border-slate-600 bg-slate-700 text-slate-100"
                  >
                    <span>Fiche financière</span>
                    <span>{collapseFinancial ? '+' : '-'}</span>
                  </button>
                  <div className={`border border-slate-700 rounded bg-slate-800 overflow-hidden ${collapseFinancial ? 'hidden' : 'block'}`}>
                    {isEditMode && (
                      <div className="p-2 border-b border-slate-700 space-y-2 bg-slate-850">
                        <label className="block space-y-1">
                          <span className="text-[10px] text-slate-300">Type source</span>
                          <select
                            className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-[11px]"
                            value={editPayload.type_source}
                            onChange={(event) => setEditPayload((prev) => ({ ...prev, type_source: event.target.value }))}
                          >
                            <option value="">Sélectionner</option>
                            <option value="cotation">Cotation</option>
                            <option value="ao">AO</option>
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] text-slate-300">PO Number</span>
                          <input
                            className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-[11px]"
                            value={editPayload.po_number}
                            onChange={(event) => setEditPayload((prev) => ({ ...prev, po_number: event.target.value }))}
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] text-slate-300">Service vendu</span>
                          <input
                            className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-[11px]"
                            value={editPayload.service_vendu}
                            onChange={(event) => setEditPayload((prev) => ({ ...prev, service_vendu: event.target.value }))}
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] text-slate-300">Gestionnaire dossier</span>
                          <input
                            className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-[11px]"
                            value={editPayload.gestionnaire_dossier}
                            onChange={(event) => setEditPayload((prev) => ({ ...prev, gestionnaire_dossier: event.target.value }))}
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] text-slate-300">Nature</span>
                          <input
                            className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-[11px]"
                            value={editPayload.nature}
                            onChange={(event) => setEditPayload((prev) => ({ ...prev, nature: event.target.value }))}
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] text-slate-300">Instruction facturation</span>
                          <textarea
                            className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-[11px]"
                            rows={3}
                            value={editPayload.instruction_facturation}
                            onChange={(event) => setEditPayload((prev) => ({ ...prev, instruction_facturation: event.target.value }))}
                          />
                        </label>
                      </div>
                    )}
                    <table className="w-full text-[11px]">
                      <thead className="bg-slate-700">
                        <tr>
                          <th className="px-2 py-1.5 text-left w-[45%]">Donnée</th>
                          <th className="px-2 py-1.5 text-left">Valeur</th>
                        </tr>
                      </thead>
                      <tbody>
                        {financialDetailRows.map((entry) => (
                          <tr key={`ff-${entry.key}`} className="border-t border-slate-700 align-top">
                            <td className="px-2 py-1.5 font-bold text-slate-100">
                              {entry.label ?? toFieldLabel(entry.key)}
                            </td>
                            <td className="px-2 py-1.5 break-all text-slate-200">{renderDetailValue(entry.key, entry.value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setCollapseCotation((prev) => !prev)}
                    className="w-full flex items-center justify-between font-semibold mb-1 px-2 py-1.5 rounded border border-slate-600 bg-slate-700 text-slate-100"
                  >
                    <span>Cotation liée</span>
                    <span>{collapseCotation ? '+' : '-'}</span>
                  </button>
                  {cotationDetailRows.length > 0 ? (
                    <div className={`border border-slate-700 rounded bg-slate-800 overflow-hidden ${collapseCotation ? 'hidden' : 'block'}`}>
                      <table className="w-full text-[11px]">
                        <thead className="bg-slate-700">
                          <tr>
                            <th className="px-2 py-1.5 text-left w-[45%]">Donnée</th>
                            <th className="px-2 py-1.5 text-left">Valeur</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cotationDetailRows.map((entry) => (
                            <tr key={`cot-${entry.key}`} className="border-t border-slate-700 align-top">
                              <td className="px-2 py-1.5 font-bold text-slate-100">{toFieldLabel(entry.key)}</td>
                              <td className="px-2 py-1.5 break-all text-slate-200">{renderDetailValue(entry.key, entry.value)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-slate-400">Aucune cotation liée trouvée.</div>
                  )}
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setCollapseDocuments((prev) => !prev)}
                    className="w-full flex items-center justify-between font-semibold mb-1 px-2 py-1.5 rounded border border-slate-600 bg-slate-700 text-slate-100"
                  >
                    <span>Documents attachés</span>
                    <span>{collapseDocuments ? '+' : '-'}</span>
                  </button>
                  <div className={`space-y-1 ${collapseDocuments ? 'hidden' : 'block'}`}>
                    {Array.from(
                      new Set([
                        ...parseStoredFilePaths(viewModalRow.hasfile),
                        ...parseStoredFilePaths(linkedCotationByFfId[viewModalRow.id]?.hasfile),
                      ])
                    ).map((doc, index) => (
                      <div key={`doc-${index}`} className="truncate text-blue-700" title={doc}>
                        - {doc.split('/').pop() || doc}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="overflow-y-auto p-3 space-y-3">
                <div className="border border-slate-200 rounded overflow-hidden">
                  <div className="px-3 py-2 text-sm font-semibold bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span>Débours</span>
                    {isEditMode && (
                      <button
                        type="button"
                        onClick={() => addNewLine('debours')}
                        className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Plus size={12} />
                        Ajouter libellé
                      </button>
                    )}
                  </div>
                  <table className="w-full text-[11px] table-auto">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-2 py-2 text-left">Désignation</th>
                        <th className="px-2 py-2 text-left">Unité</th>
                        <th className="px-2 py-2 text-right">Qty</th>
                        <th className="px-2 py-2 text-right">PU</th>
                        <th className="px-2 py-2 text-right">Total HT</th>
                        <th className="px-2 py-2 text-right">TVA 16%</th>
                        <th className="px-2 py-2 text-right">TTC</th>
                        <th className="px-2 py-2 text-right bg-indigo-50">UP Buy</th>
                        <th className="px-2 py-2 text-right">PU achat</th>
                        <th className="px-2 py-2 text-right bg-indigo-50">TVA 16%</th>
                        <th className="px-2 py-2 text-right bg-indigo-50">TTC Achat</th>
                        <th className="px-2 py-2 text-right">Marge</th>
                        <th className="px-2 py-2 text-right">%</th>
                        {isEditMode && <th className="px-2 py-2 text-center">🗑</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {modalDebours.length === 0 ? (
                        <tr><td colSpan={isEditMode ? 14 : 13} className="px-2 py-3 text-slate-500">Aucun débours</td></tr>
                      ) : modalDebours.map((line, index) => {
                        const computed = computeLineAmounts(line);
                        return (
                          <tr
                            key={`deb-${index}`}
                            className="border-t border-slate-200 hover:bg-slate-50 transition-transform duration-150 hover:scale-[1.005]"
                            onContextMenu={(event) => {
                              if (!isEditMode) return;
                              event.preventDefault();
                              setLineContextMenu({
                                x: event.clientX,
                                y: event.clientY,
                                type: 'debours',
                                index,
                                category: String(line.category || 'Sans categorie'),
                              });
                            }}
                          >
                            <td className="px-2 py-2">
                              {isEditMode ? (
                                <input
                                  className="w-full border border-slate-300 rounded px-1 py-0.5 text-[11px]"
                                  list="ff-debours-libelles-suggestions"
                                  value={String(line.designation || '')}
                                  onChange={(event) => {
                                    const nextDesignation = event.target.value;
                                    updateEditableLine('debours', index, 'designation', nextDesignation);
                                    applySuggestedLibelle('debours', index, nextDesignation);
                                  }}
                                />
                              ) : String(line.designation || '-')}
                            </td>
                            <td className="px-2 py-2">
                              {isEditMode ? (
                                <input
                                  className="w-full border border-slate-300 rounded px-1 py-0.5 text-[11px]"
                                  value={String(line.uomSymbol || line.unit || '')}
                                  onChange={(event) => updateEditableLine('debours', index, 'uomSymbol', event.target.value)}
                                />
                              ) : String(line.uomSymbol || line.unit || '-')}
                            </td>
                            <td className="px-2 py-2 text-right">{isEditMode ? <input type="number" step="0.01" className="w-20 border border-slate-300 rounded px-1 py-0.5 text-[11px] text-right" value={String(line.qty || '')} onChange={(event) => updateEditableLine('debours', index, 'qty', event.target.value)} /> : fmt(computed.qty)}</td>
                            <td className="px-2 py-2 text-right">{isEditMode ? <input type="number" step="0.01" className="w-20 border border-slate-300 rounded px-1 py-0.5 text-[11px] text-right" value={String(line.up || '')} onChange={(event) => updateEditableLine('debours', index, 'up', event.target.value)} /> : fmt(computed.up)}</td>
                            <td className="px-2 py-2 text-right font-semibold">{fmt(computed.totalHt)}</td>
                            <td className="px-2 py-2 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <span>{fmt(computed.vat)}</span>
                                {isEditMode && (
                                  <input
                                    type="checkbox"
                                    checked={computed.hasVat}
                                    onChange={(event) => updateEditableLine('debours', index, 'hasVat', event.target.checked ? 'true' : '')}
                                  />
                                )}
                              </div>
                            </td>
                            <td className="px-2 py-2 text-right font-semibold">{fmt(computed.ttc)}</td>
                            <td className="px-2 py-2 text-right bg-indigo-50">{isEditMode ? <input type="number" step="0.01" className="w-20 border border-slate-300 rounded px-1 py-0.5 text-[11px] text-right" value={String(line.upBuy || '')} onChange={(event) => updateEditableLine('debours', index, 'upBuy', event.target.value)} /> : fmt(computed.upBuy)}</td>
                            <td className="px-2 py-2 text-right bg-indigo-50 font-semibold">{fmt(computed.upBuy)}</td>
                            <td className="px-2 py-2 text-right bg-indigo-50">{fmt(computed.vatBuy)}</td>
                            <td className="px-2 py-2 text-right bg-indigo-50 font-semibold">{fmt(computed.ttcAchat)}</td>
                            <td className="px-2 py-2 text-right">{fmt(computed.marge)}</td>
                            <td className="px-2 py-2 text-right">{fmt(computed.margePct)}%</td>
                            {isEditMode && (
                              <td className="px-2 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => removeLine('debours', index)}
                                  className="inline-flex rounded border border-rose-300 p-1 text-rose-700 hover:bg-rose-50"
                                  title="Retirer la ligne"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {modalDebours.length > 0 && (
                        <tr className="border-t border-slate-300 bg-slate-50 font-bold">
                          <td className="px-2 py-2">TOTAL</td>
                          <td className="px-2 py-2">-</td>
                          <td className="px-2 py-2 text-right">{fmt(deboursTotals.qty)}</td>
                          <td className="px-2 py-2 text-right">-</td>
                          <td className="px-2 py-2 text-right">-</td>
                          <td className="px-2 py-2 text-right">-</td>
                          <td className="px-2 py-2 text-right">{fmt(deboursTotals.ttc)}</td>
                          <td className="px-2 py-2 text-right bg-indigo-50">-</td>
                          <td className="px-2 py-2 text-right bg-indigo-50">{fmt(deboursTotals.buy)}</td>
                          <td className="px-2 py-2 text-right bg-indigo-50">{fmt(deboursTotals.vatBuy)}</td>
                          <td className="px-2 py-2 text-right bg-indigo-50">{fmt(deboursTotals.ttcAchat)}</td>
                          <td className="px-2 py-2 text-right">{fmt(deboursTotals.marge)}</td>
                          <td className="px-2 py-2 text-right">{fmt(deboursTotals.ttc > 0 ? (deboursTotals.marge / deboursTotals.ttc) * 100 : 0)}%</td>
                          {isEditMode && <td className="px-2 py-2 text-right"> </td>}
                        </tr>
                      )}
                    </tbody>
                  </table>
                  {isEditMode && (
                    <datalist id="ff-debours-libelles-suggestions">
                      {suggestedDeboursOptions.map((option) => (
                        <option key={`deb-lib-${option}`} value={option} />
                      ))}
                    </datalist>
                  )}
                </div>
                <div className="border border-slate-200 rounded overflow-hidden">
                  <div className="px-3 py-2 text-sm font-semibold bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span>Prestations</span>
                    {isEditMode && (
                      <button
                        type="button"
                        onClick={() => addNewLine('prestations')}
                        className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Plus size={12} />
                        Ajouter libellé
                      </button>
                    )}
                  </div>
                  <table className="w-full text-[11px] table-auto">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-2 py-2 text-left">Désignation</th>
                        <th className="px-2 py-2 text-left">Unité</th>
                        <th className="px-2 py-2 text-right">Qty</th>
                        <th className="px-2 py-2 text-right">PU</th>
                        <th className="px-2 py-2 text-right">Total HT</th>
                        <th className="px-2 py-2 text-right">TVA 16%</th>
                        <th className="px-2 py-2 text-right">TTC</th>
                        <th className="px-2 py-2 text-right bg-indigo-50">UP Buy</th>
                        <th className="px-2 py-2 text-right">PU achat</th>
                        <th className="px-2 py-2 text-right bg-indigo-50">TVA 16%</th>
                        <th className="px-2 py-2 text-right bg-indigo-50">TTC Achat</th>
                        <th className="px-2 py-2 text-right">Marge</th>
                        <th className="px-2 py-2 text-right">%</th>
                        {isEditMode && <th className="px-2 py-2 text-center">🗑</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {modalPrestations.length === 0 ? (
                        <tr><td colSpan={isEditMode ? 14 : 13} className="px-2 py-3 text-slate-500">Aucune prestation</td></tr>
                      ) : modalPrestations.map((line, index) => {
                        const computed = computeLineAmounts(line);
                        return (
                          <tr
                            key={`pres-${index}`}
                            className="border-t border-slate-200 hover:bg-slate-50 transition-transform duration-150 hover:scale-[1.005]"
                            onContextMenu={(event) => {
                              if (!isEditMode) return;
                              event.preventDefault();
                              setLineContextMenu({
                                x: event.clientX,
                                y: event.clientY,
                                type: 'prestations',
                                index,
                                category: String(line.category || 'Sans categorie'),
                              });
                            }}
                          >
                            <td className="px-2 py-2">
                              {isEditMode ? (
                                <input
                                  className="w-full border border-slate-300 rounded px-1 py-0.5 text-[11px]"
                                  list="ff-prestations-libelles-suggestions"
                                  value={String(line.designation || '')}
                                  onChange={(event) => {
                                    const nextDesignation = event.target.value;
                                    updateEditableLine('prestations', index, 'designation', nextDesignation);
                                    applySuggestedLibelle('prestations', index, nextDesignation);
                                  }}
                                />
                              ) : String(line.designation || '-')}
                            </td>
                            <td className="px-2 py-2">
                              {isEditMode ? (
                                <input
                                  className="w-full border border-slate-300 rounded px-1 py-0.5 text-[11px]"
                                  value={String(line.uomSymbol || line.unit || '')}
                                  onChange={(event) => updateEditableLine('prestations', index, 'uomSymbol', event.target.value)}
                                />
                              ) : String(line.uomSymbol || line.unit || '-')}
                            </td>
                            <td className="px-2 py-2 text-right">{isEditMode ? <input type="number" step="0.01" className="w-20 border border-slate-300 rounded px-1 py-0.5 text-[11px] text-right" value={String(line.qty || '')} onChange={(event) => updateEditableLine('prestations', index, 'qty', event.target.value)} /> : fmt(computed.qty)}</td>
                            <td className="px-2 py-2 text-right">{isEditMode ? <input type="number" step="0.01" className="w-20 border border-slate-300 rounded px-1 py-0.5 text-[11px] text-right" value={String(line.up || '')} onChange={(event) => updateEditableLine('prestations', index, 'up', event.target.value)} /> : fmt(computed.up)}</td>
                            <td className="px-2 py-2 text-right font-semibold">{fmt(computed.totalHt)}</td>
                            <td className="px-2 py-2 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <span>{fmt(computed.vat)}</span>
                                {isEditMode && (
                                  <input
                                    type="checkbox"
                                    checked={computed.hasVat}
                                    onChange={(event) => updateEditableLine('prestations', index, 'hasVat', event.target.checked ? 'true' : '')}
                                  />
                                )}
                              </div>
                            </td>
                            <td className="px-2 py-2 text-right font-semibold">{fmt(computed.ttc)}</td>
                            <td className="px-2 py-2 text-right bg-indigo-50">{isEditMode ? <input type="number" step="0.01" className="w-20 border border-slate-300 rounded px-1 py-0.5 text-[11px] text-right" value={String(line.upBuy || '')} onChange={(event) => updateEditableLine('prestations', index, 'upBuy', event.target.value)} /> : fmt(computed.upBuy)}</td>
                            <td className="px-2 py-2 text-right bg-indigo-50 font-semibold">{fmt(computed.upBuy)}</td>
                            <td className="px-2 py-2 text-right bg-indigo-50">{fmt(computed.vatBuy)}</td>
                            <td className="px-2 py-2 text-right bg-indigo-50 font-semibold">{fmt(computed.ttcAchat)}</td>
                            <td className="px-2 py-2 text-right">{fmt(computed.marge)}</td>
                            <td className="px-2 py-2 text-right">{fmt(computed.margePct)}%</td>
                            {isEditMode && (
                              <td className="px-2 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => removeLine('prestations', index)}
                                  className="inline-flex rounded border border-rose-300 p-1 text-rose-700 hover:bg-rose-50"
                                  title="Retirer la ligne"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {modalPrestations.length > 0 && (
                        <tr className="border-t border-slate-300 bg-slate-50 font-bold">
                          <td className="px-2 py-2">TOTAL</td>
                          <td className="px-2 py-2">-</td>
                          <td className="px-2 py-2 text-right">{fmt(prestationTotals.qty)}</td>
                          <td className="px-2 py-2 text-right">-</td>
                          <td className="px-2 py-2 text-right">-</td>
                          <td className="px-2 py-2 text-right">-</td>
                          <td className="px-2 py-2 text-right">{fmt(prestationTotals.ttc)}</td>
                          <td className="px-2 py-2 text-right bg-indigo-50">-</td>
                          <td className="px-2 py-2 text-right bg-indigo-50">{fmt(prestationTotals.buy)}</td>
                          <td className="px-2 py-2 text-right bg-indigo-50">{fmt(prestationTotals.vatBuy)}</td>
                          <td className="px-2 py-2 text-right bg-indigo-50">{fmt(prestationTotals.ttcAchat)}</td>
                          <td className="px-2 py-2 text-right">{fmt(prestationTotals.marge)}</td>
                          <td className="px-2 py-2 text-right">{fmt(prestationTotals.ttc > 0 ? (prestationTotals.marge / prestationTotals.ttc) * 100 : 0)}%</td>
                          {isEditMode && <td className="px-2 py-2 text-right"> </td>}
                        </tr>
                      )}
                    </tbody>
                  </table>
                  {isEditMode && (
                    <datalist id="ff-prestations-libelles-suggestions">
                      {suggestedPrestationsOptions.map((option) => (
                        <option key={`pre-lib-${option}`} value={option} />
                      ))}
                    </datalist>
                  )}
                </div>
                <div className="border border-slate-200 rounded overflow-hidden text-xs bg-white">
                  <div className="px-3 py-2 font-semibold border-b border-slate-200 text-rose-700">Récapitulatif</div>
                  <div className="grid grid-cols-2 md:grid-cols-4">
                    <div className="border-r border-b border-slate-200 p-2">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">Total débours achat</div>
                      <div className="font-semibold text-slate-900">{fmt(modalRecapSummary.totalDeboursAchat)}</div>
                    </div>
                    <div className="border-r border-b border-slate-200 p-2 md:border-r">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">Total débours vente</div>
                      <div className="font-semibold text-emerald-700">{fmt(modalRecapSummary.totalDeboursVente)}</div>
                    </div>
                    <div className="border-r border-b border-slate-200 p-2">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">Marge débours</div>
                      <div className="font-semibold text-rose-700">{fmt(modalRecapSummary.margeDebours)}</div>
                    </div>
                    <div className="border-b border-slate-200 p-2">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">Prestations</div>
                      <div className="font-semibold text-violet-700">{fmt(modalRecapSummary.totalPrestations)}</div>
                    </div>
                    <div className="border-r border-slate-200 p-2">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">Total TVA</div>
                      <div className="font-semibold text-slate-900">{fmt(modalRecapSummary.totalTva)}</div>
                    </div>
                    <div className="border-r border-slate-200 p-2">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">Marge globale</div>
                      <div className="font-semibold text-slate-900">{fmt(modalRecapSummary.margeGlobale)}</div>
                    </div>
                    <div className="border-r border-slate-200 p-2">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">% Marge</div>
                      <div className="font-semibold text-slate-900">{fmt(modalRecapSummary.margePct)}%</div>
                    </div>
                    <div className="bg-rose-800 text-white p-2 flex flex-col justify-center min-h-[4rem]">
                      <div className="text-[10px] uppercase tracking-wide text-white/90">Total à facturer</div>
                      <div className="font-semibold text-base">{fmt(modalRecapSummary.totalAFacturer)}</div>
                    </div>
                  </div>
                </div>
                <div className="border border-slate-200 rounded overflow-hidden bg-slate-50 p-3">
                  <div className="text-sm font-semibold text-slate-800 mb-2">Validations</div>
                  <div className="rounded-sm overflow-hidden border border-slate-300 bg-slate-300 grid grid-cols-2 lg:grid-cols-4 gap-px">
                    {(
                      [
                        { title: 'Commercial', column: 'validation_commercial' as const, perm: 'valider_commercial' },
                        { title: 'Opération', column: 'validation_operation' as const, perm: 'valider_operation' },
                        { title: 'Finances', column: 'validation_finances' as const, perm: 'valider_finances' },
                        { title: 'DG', column: 'validation_dg' as const, perm: 'valider_dg' },
                      ] as const
                    ).map(({ title, column, perm }) => {
                      const filled = hasValidationData(viewModalRow[column]);
                      const showCheckbox = ffValidationUiAllowed(perm) && !filled;
                      const busy = validationSaving === column;
                      const validationRec = filled ? parseValidationRecord(viewModalRow[column]) : null;
                      const signerEmail = validationRec?.email?.trim().toLowerCase() || '';
                      const signatureUrl =
                        signerEmail && signatureByEmail[signerEmail] ? signatureByEmail[signerEmail] : null;
                      const footerValidated = validationRec
                        ? validationFooterLabel(validationRec, agentNameByEmail)
                        : '';
                      return (
                        <div
                          key={column}
                          className={`flex flex-col min-h-[11rem] bg-white px-2 pt-2 pb-2 ${
                            filled ? 'bg-emerald-50/95 ring-1 ring-inset ring-emerald-400/70' : ''
                          }`}
                        >
                          <div className="text-[10px] uppercase tracking-wide text-slate-600 font-bold shrink-0 border-b border-slate-200 pb-1.5 mb-1 text-center">
                            {title}
                          </div>
                          <div className="flex-1 flex flex-col min-h-0">
                            {filled && validationRec ? (
                              <>
                                <div className="flex-1 flex items-center justify-center min-h-[5rem] px-0.5 py-2">
                                  {signatureUrl ? (
                                    <img
                                      src={signatureUrl}
                                      alt=""
                                      className="max-h-24 max-w-full object-contain"
                                      onError={(e) => {
                                        e.currentTarget.style.visibility = 'hidden';
                                      }}
                                    />
                                  ) : null}
                                </div>
                                <div className="shrink-0 border-t border-slate-200 pt-1.5 pb-0.5 text-center">
                                  <span className="text-[10px] font-medium text-emerald-900 leading-snug break-words">
                                    {footerValidated || parseValidationDisplay(viewModalRow[column])}
                                  </span>
                                </div>
                              </>
                            ) : filled ? (
                              <div className="flex-1 flex items-center justify-center px-1 py-3">
                                <span className="text-[10px] font-medium text-emerald-900 text-center leading-snug">
                                  {parseValidationDisplay(viewModalRow[column])}
                                </span>
                              </div>
                            ) : (
                              <>
                                <div className="flex-1 flex flex-col items-center justify-center gap-2 px-0.5 py-3 min-h-[6rem]">
                                  {showCheckbox ? (
                                    <>
                                      <label
                                        className={`inline-flex cursor-pointer select-none ${busy ? 'opacity-60 pointer-events-none' : ''}`}
                                      >
                                        <input
                                          type="checkbox"
                                          disabled={busy}
                                          checked={false}
                                          onChange={() => void persistValidation(column, perm)}
                                          className="h-5 w-5 rounded-sm border border-slate-400 accent-emerald-600 focus:ring-1 focus:ring-emerald-500 focus:ring-offset-0"
                                        />
                                      </label>
                                      <span className="text-[10px] text-slate-600 leading-snug text-center">
                                        Cocher pour valider
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[11px] text-slate-500 text-center">En attente</span>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            {isEditMode && (
              <div className="px-4 py-3 border-t border-slate-700 bg-slate-900 text-slate-100 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditMode(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-500 text-slate-100 hover:bg-slate-800 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => void saveEditedFinancialSheet()}
                  disabled={editSaving}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-700 text-white hover:bg-rose-600 transition-colors disabled:opacity-50"
                >
                  {editSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <GrilleFacturationModal
        isOpen={Boolean(pdfModalRow)}
        onClose={() => setPdfModalRow(null)}
        data={{
          code: String(pdfModalRow?.code || '-'),
          type_source: String(pdfModalRow?.type_source || '-'),
          reference_source: String(pdfModalRow?.reference_source || '-'),
          date_fiche: pdfModalRow?.created_at ? new Date(String(pdfModalRow.created_at)).toLocaleDateString('fr-FR') : '-',
          po_number: String(pdfModalRow?.po_number || ''),
          bureau: String(pdfModalRow?.region || '-'),
          client: String(pdfModalRow?.client || '-'),
          service_vendu: String(pdfModalRow?.service_vendu || '-'),
          gestionnaire_dossier: String(pdfModalRow?.gestionnaire_dossier || ''),
          categorie_nature: String(pdfModalRow?.nature || ''),
          mouvement: String(pdfModalRow?.mouvement || ''),
          devise: String(pdfModalRow?.devise || 'USD'),
          nature: String(pdfModalRow?.nature || ''),
          instruction_facturation: String(pdfModalRow?.instruction_facturation || ''),
          debours: pdfModalRow ? parseFinancialLines(pdfModalRow.debours) : [],
          prestation: pdfModalRow ? parseFinancialLines(pdfModalRow.prestations) : [],
          totalDeboursAchat: pdfModalRow ? getFinancialTotals(pdfModalRow).totalDeboursAchat : 0,
          totalDeboursVente: 0,
          margeDebours: 0,
          totalPrestations: 0,
          totalTva: 0,
          margeGlobale: pdfModalRow ? getFinancialTotals(pdfModalRow).marge : 0,
          margePct: 0,
          totalAFacturer: pdfModalRow ? getFinancialTotals(pdfModalRow).totalAFacturer : 0,
        }}
      />
      {isEditMode && lineContextMenu && (
        <div className="fixed inset-0 z-[140]" onClick={() => setLineContextMenu(null)}>
          <div
            className="absolute z-[141] min-w-[190px] rounded border border-slate-200 bg-white p-1 shadow-lg"
            style={{ left: lineContextMenu.x, top: lineContextMenu.y }}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="block w-full rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
              onClick={() => {
                addNewLine(lineContextMenu.type, lineContextMenu.category);
                setLineContextMenu(null);
              }}
            >
              Ajouter un autre libellé
            </button>
            <button
              type="button"
              className="block w-full rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
              onClick={() => {
                const target = getSectionRows(lineContextMenu.type)[lineContextMenu.index];
                if (!target) return;
                setEditingLineModal({
                  type: lineContextMenu.type,
                  index: lineContextMenu.index,
                  designation: String(target.designation || ''),
                  category: String(target.category || 'Sans categorie'),
                  unit: String(target.uomSymbol || target.unit || ''),
                  qty: String(target.qty || ''),
                  up: String(target.up || ''),
                  upBuy: String(target.upBuy || ''),
                  vat: target.hasVat ? 'true' : '',
                  vatBuy: target.hasVat ? 'true' : '',
                });
                setLineContextMenu(null);
              }}
            >
              Modifier le libellé
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
              onClick={() => {
                moveLine(lineContextMenu.type, lineContextMenu.index, 'up');
                setLineContextMenu(null);
              }}
            >
              <ArrowUp size={12} /> Monter
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
              onClick={() => {
                moveLine(lineContextMenu.type, lineContextMenu.index, 'down');
                setLineContextMenu(null);
              }}
            >
              <ArrowDown size={12} /> Descendre
            </button>
            <button
              type="button"
              className="block w-full rounded px-2 py-1 text-left text-xs text-rose-700 hover:bg-rose-50"
              onClick={() => {
                removeLine(lineContextMenu.type, lineContextMenu.index);
                setLineContextMenu(null);
              }}
            >
              Retirer libellé
            </button>
          </div>
        </div>
      )}
      {showRejectSidebar && viewModalRow && (
        <div className="fixed inset-0 z-[150]">
          <div className="absolute inset-0 bg-black/55" onClick={() => setShowRejectSidebar(false)} />
          <aside className="absolute right-0 top-0 h-full w-full max-w-md border-l border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
                <h3 className="text-sm font-semibold">{rejectSidebarMode === 'history' ? 'Historique des rejets' : 'Rejet fiche financière'}</h3>
                <button
                  type="button"
                  onClick={() => setShowRejectSidebar(false)}
                  className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="flex-1 p-4">
                {rejectSidebarMode === 'new' ? (
                  <>
                    <label className="mb-2 block text-xs font-semibold text-slate-300">Raison du rejet</label>
                    <textarea
                      value={rejectReason}
                      onChange={(event) => setRejectReason(event.target.value)}
                      rows={8}
                      placeholder="Saisir la raison..."
                      className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
                    />
                  </>
                ) : (
                  <div className="space-y-2">
                    {parseRejectionHistory(viewModalRow.Rejet).length === 0 ? (
                      <div className="text-xs text-slate-400">Aucun rejet enregistré.</div>
                    ) : (
                      parseRejectionHistory(viewModalRow.Rejet)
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
                  onClick={() => setShowRejectSidebar(false)}
                  disabled={rejectSubmitting}
                  className="rounded border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => void submitFinancialRejection()}
                  disabled={rejectSubmitting || rejectSidebarMode === 'history'}
                  className="rounded bg-gradient-to-r from-rose-600 to-red-500 px-3 py-2 text-xs font-semibold text-white hover:from-rose-500 hover:to-red-400 disabled:opacity-60"
                >
                  {rejectSubmitting ? 'Rejet...' : 'Rejeter'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
      {isEditMode && editingLineModal && (
        <div className="fixed inset-0 z-[145] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-900">Modifier le libellé</h3>
              <button type="button" onClick={() => setEditingLineModal(null)} className="rounded p-1 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 text-sm">
              <label className="space-y-1 md:col-span-2">
                <span className="text-xs font-semibold text-slate-700">Désignation</span>
                <input
                  className="w-full rounded border border-slate-300 px-2 py-1.5"
                  list="ff-modal-libelles-suggestions"
                  value={editingLineModal.designation}
                  onChange={(event) => setEditingLineModal((prev) => (prev ? { ...prev, designation: event.target.value } : prev))}
                />
                <datalist id="ff-modal-libelles-suggestions">
                  {suggestedDesignationOptions.map((option) => (
                    <option key={`modal-lib-${option}`} value={option} />
                  ))}
                </datalist>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Catégorie</span>
                <input className="w-full rounded border border-slate-300 px-2 py-1.5" value={editingLineModal.category} onChange={(event) => setEditingLineModal((prev) => (prev ? { ...prev, category: event.target.value } : prev))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Unité</span>
                <input className="w-full rounded border border-slate-300 px-2 py-1.5" value={editingLineModal.unit} onChange={(event) => setEditingLineModal((prev) => (prev ? { ...prev, unit: event.target.value } : prev))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Qty</span>
                <input className="w-full rounded border border-slate-300 px-2 py-1.5" value={editingLineModal.qty} onChange={(event) => setEditingLineModal((prev) => (prev ? { ...prev, qty: event.target.value } : prev))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">PU</span>
                <input className="w-full rounded border border-slate-300 px-2 py-1.5" value={editingLineModal.up} onChange={(event) => setEditingLineModal((prev) => (prev ? { ...prev, up: event.target.value } : prev))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">UP Buy</span>
                <input className="w-full rounded border border-slate-300 px-2 py-1.5" value={editingLineModal.upBuy} onChange={(event) => setEditingLineModal((prev) => (prev ? { ...prev, upBuy: event.target.value } : prev))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">TVA 16%</span>
                <label className="inline-flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={Boolean(editingLineModal.vat)}
                    onChange={(event) =>
                      setEditingLineModal((prev) => (prev ? { ...prev, vat: event.target.checked ? 'true' : '', vatBuy: event.target.checked ? 'true' : '' } : prev))
                    }
                  />
                  <span>Appliquer TVA</span>
                </label>
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
              <button type="button" onClick={() => setEditingLineModal(null)} className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Annuler
              </button>
              <button
                type="button"
                className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                onClick={() => {
                  setSectionRows(editingLineModal.type, (prev) =>
                    prev.map((row, i) =>
                      i === editingLineModal.index
                        ? {
                            ...row,
                            designation: editingLineModal.designation,
                            category: editingLineModal.category,
                            uomSymbol: editingLineModal.unit,
                            unit: editingLineModal.unit,
                            qty: editingLineModal.qty,
                            up: editingLineModal.up,
                            upBuy: editingLineModal.upBuy,
                            hasVat: Boolean(editingLineModal.vat),
                          }
                        : row
                    )
                  );
                  setEditingLineModal(null);
                }}
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
      {openDossierModalOpen && (
        <div className="fixed inset-0 z-[170] bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-auto rounded-xl border border-slate-300 bg-white">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-900">Ouvrir le dossier</div>
              <button
                type="button"
                onClick={() => {
                  setOpenDossierModalOpen(false);
                  setOpenDossierModalRow(null);
                  setOpenDossierFfInput('');
                  setOpenDossierSuggestionsOpen(false);
                }}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 space-y-4 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-1">NUMÉRO DOSSIER</div>
                <input
                  className="w-full border border-slate-300 rounded px-2 py-2 bg-slate-100"
                  value={openDossierGenerating ? 'Génération...' : (generatedDossierNumber || '')}
                  disabled
                />
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">NUMÉRO FICHE FINANCIÈRE</div>
                <div className="relative">
                  <input
                    className="w-full border border-slate-300 rounded px-2 py-2"
                    value={openDossierFfInput}
                    placeholder={openDossierEligibleLoading ? 'Chargement des FF...' : 'Saisir ou choisir une fiche financière'}
                    onFocus={() => setOpenDossierSuggestionsOpen(true)}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setOpenDossierFfInput(nextValue);
                      setOpenDossierSuggestionsOpen(true);
                      if (!nextValue.trim()) {
                        setOpenDossierModalRow(null);
                        setGeneratedDossierNumber('');
                      }
                    }}
                  />
                  {openDossierSuggestionsOpen && (
                    <div className="absolute z-20 mt-1 w-full max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white shadow-xl p-1">
                      {openDossierFilteredSuggestions.length === 0 ? (
                        <div className="px-2 py-2 text-[11px] text-slate-500">Aucune fiche trouvée.</div>
                      ) : (
                        openDossierFilteredSuggestions.map((row) => (
                          <button
                            key={`ff-suggest-card-${row.id}`}
                            type="button"
                            className="w-full text-left rounded-md px-2 py-2 hover:bg-slate-50 border border-transparent hover:border-slate-200 transition"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              setOpenDossierFfInput(String(row.code || '').trim());
                              void openDossierFromFinancialSheet(row);
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-indigo-700">{String(row.code || '-')}</span>
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${serviceBadgeClass(row.service_vendu)}`}>
                                {String(row.service_vendu || '-')}
                              </span>
                            </div>
                            <div className="mt-1 text-[11px] text-slate-700">{String(row.client || '-')}</div>
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              Région: {String(row.region || '-')} | Transport: {String(row['mode de transport'] || '-')}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
                <div className="mt-1 text-[10px] text-slate-500">
                  Suggestions: toutes les FF ({openDossierEligibleRows.length})
                </div>
              </div>
              <div className={`${!openDossierModalRow ? 'opacity-50 pointer-events-none' : ''}`}>
                <div className="text-slate-600">🔒 Sélectionnez une Fiche Financière pour déverrouiller la saisie du dossier</div>
                <div className="grid grid-cols-1 lg:grid-cols-[30%_70%] gap-4 mt-3">
                  <div className="space-y-3 rounded border border-slate-200 bg-slate-50 p-3">
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">MODE DE TRANSPORT *</div>
                      <input className="w-full border border-slate-300 rounded px-2 py-2 bg-slate-100" value={openDossierForm.transportMode || '-'} disabled />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">Client</div>
                      <input className="w-full border border-slate-300 rounded px-2 py-2 bg-slate-100" value={openDossierForm.client || '-'} disabled />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">NUM. COTATION</div>
                      <input className="w-full border border-slate-300 rounded px-2 py-2 bg-slate-100" value={openDossierForm.numCotation} disabled />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">MONTANT COTATION (USD)</div>
                      <input className="w-full border border-slate-300 rounded px-2 py-2 bg-slate-100" value={openDossierForm.montantCotation} disabled />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">Services</div>
                      <input className="w-full border border-slate-300 rounded px-2 py-2 bg-slate-100" value={openDossierForm.service || '-'} disabled />
                    </div>
                  </div>
                  <div className="space-y-3 lg:mr-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="font-semibold text-slate-700 mb-1">DATE D'OUVERTURE</div>
                        <input
                          type="date"
                          className="w-full border border-slate-300 rounded px-2 py-2"
                          value={openDossierForm.dateOuverture}
                          onChange={(event) => setOpenDossierForm((prev) => ({ ...prev, dateOuverture: event.target.value }))}
                          disabled={!openDossierModalRow}
                        />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700 mb-1">DATE DÉBUT ESTIMÉ DES OPÉRATIONS</div>
                        <input
                          type="date"
                          className="w-full border border-slate-300 rounded px-2 py-2"
                          value={openDossierForm.dateDebutEstime}
                          onChange={(event) => setOpenDossierForm((prev) => ({ ...prev, dateDebutEstime: event.target.value }))}
                          disabled={!openDossierModalRow}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="font-semibold text-slate-700 mb-1">ETA</div>
                        <input
                          type="date"
                          className="w-full border border-slate-300 rounded px-2 py-2"
                          value={openDossierForm.eta}
                          onChange={(event) => setOpenDossierForm((prev) => ({ ...prev, eta: event.target.value }))}
                          disabled={!openDossierModalRow}
                        />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700 mb-1">ATA</div>
                        <input
                          type="date"
                          className="w-full border border-slate-300 rounded px-2 py-2"
                          value={openDossierForm.ata}
                          onChange={(event) => setOpenDossierForm((prev) => ({ ...prev, ata: event.target.value }))}
                          disabled={!openDossierModalRow}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">SCOPE OF WORK</div>
                      <input
                        className="w-full border border-slate-300 rounded px-2 py-2"
                        value={openDossierForm.scopeOfWork}
                        onChange={(event) => setOpenDossierForm((prev) => ({ ...prev, scopeOfWork: event.target.value }))}
                        disabled={!openDossierModalRow}
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <div className="font-semibold text-slate-700">PERSONNE DE CONTACT</div>
                        <button
                          type="button"
                          onClick={() => void openOpenDossierPocModal()}
                          className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-600 hover:underline"
                          disabled={!openDossierModalRow}
                        >
                          Ajouter
                        </button>
                      </div>
                      <select
                        className="w-full border border-slate-300 rounded px-2 py-2"
                        value={openDossierForm.personneContact}
                        onChange={(event) => setOpenDossierForm((prev) => ({ ...prev, personneContact: event.target.value }))}
                        disabled={!openDossierModalRow}
                      >
                        <option value="">Sélectionner un POC</option>
                        {openDossierPocOptions.map((opt) => (
                          <option key={`poc-${opt.value}`} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    className="px-3 py-2 rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setOpenDossierModalOpen(false);
                      setOpenDossierModalRow(null);
                      setOpenDossierFfInput('');
                    }}
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    className="px-3 py-2 rounded text-white bg-gradient-to-r from-indigo-700 to-blue-600 hover:from-indigo-600 hover:to-blue-500 disabled:opacity-50"
                    disabled={!isOpenDossierFormValid() || savingDossier}
                    onClick={() => void saveOpenedDossier()}
                  >
                    {savingDossier ? 'Création...' : 'Créer le dossier'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {openDossier2ModalOpen && !isNouveauDossierPicker && (
        <OpenDossier2Modal
          generatingNumber={openDossierGenerating}
          dossierNumber={generatedDossierNumber}
          ffInput={openDossierFfInput}
          ffLoading={openDossierEligibleLoading}
          ffSuggestionsOpen={openDossierSuggestionsOpen}
          ffSuggestions={openDossierFilteredSuggestions}
          eligibleCount={openDossierEligibleForPicker.length}
          hasSelectedFf={Boolean(openDossierModalRow)}
          selectedFfRow={openDossierModalRow as Record<string, unknown> | null}
          ffOptional={openDossierFfOptional}
          lockedServiceCode={openDossierServiceFilter?.code}
          meta={openDossier2Meta}
          form={{
            dateOuverture: openDossierForm.dateOuverture,
            dateDebutEstime: openDossierForm.dateDebutEstime,
            eta: openDossierForm.eta,
            ata: openDossierForm.ata,
            transportMode: openDossierForm.transportMode,
            scopeOfWork: openDossierForm.scopeOfWork,
            volume: openDossierForm.volume,
            client: openDossierForm.client,
            personneContact: openDossierForm.personneContact,
            numCotation: openDossierForm.numCotation,
            service: openDossierForm.service,
          }}
          extraValues={openDossier2ExtraValues}
          containers={openDossier2Containers}
          airCargo={openDossier2AirCargo}
          documentationItems={openDossier2Documentation}
          montantVente={openDossier2Totals.totalAFacturer}
          montantAchat={openDossier2Totals.totalDeboursAchat}
          montantMarge={openDossier2Totals.marge}
          pocOptions={openDossierPocOptions}
          saving={savingDossier}
          canSubmit={isOpenDossier2FormValid()}
          serviceBadgeClass={serviceBadgeClass}
          onClose={resetOpenDossier2Modal}
          onMetaChange={(patch) => {
            setOpenDossier2Meta((prev) => ({ ...prev, ...patch }));
            if (patch.mode) {
              const label =
                patch.mode === 'MARITIME'
                  ? 'Maritime'
                  : patch.mode === 'AIR'
                    ? 'Aérien'
                    : patch.mode === 'ROUTE'
                      ? 'Routier'
                      : patch.mode === 'FLUVIAL'
                        ? 'Fluvial'
                        : '';
              if (label) {
                setOpenDossierForm((prev) => ({ ...prev, transportMode: label }));
              }
            }
          }}
          onFfInputChange={(value) => {
            setOpenDossierFfInput(value);
            setOpenDossierSuggestionsOpen(true);
            if (!value.trim()) {
              setOpenDossierModalRow(null);
              setGeneratedDossierNumber('');
            }
          }}
          onFfFocus={() => setOpenDossierSuggestionsOpen(true)}
          onSelectFf={(row) => {
            setOpenDossierFfInput(String(row.code || '').trim());
            void openDossierFromFinancialSheet(row as FinancialSheetRow, 'v2');
          }}
          onFormChange={(patch) => setOpenDossierForm((prev) => ({ ...prev, ...patch }))}
          onExtraChange={(key, value) => setOpenDossier2ExtraValues((prev) => ({ ...prev, [key]: value }))}
          onContainersChange={setOpenDossier2Containers}
          onAirCargoChange={setOpenDossier2AirCargo}
          onDocumentationChange={setOpenDossier2Documentation}
          onAddPoc={() => void openOpenDossierPocModal()}
          onGenerateDossierNumber={() => void generateOpenDossierNumber()}
          onSubmit={() => void saveOpenedDossier()}
        />
      )}
      {openDossierPocModalOpen && openDossierPocClient && (
        <div className="fixed inset-0 z-[180] bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-5xl rounded-xl border border-slate-300 bg-white">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">POC - {openDossierPocClient.nom}</h3>
              <button type="button" onClick={() => setOpenDossierPocModalOpen(false)} className="rounded p-1 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <input
                value={openDossierPocSearch}
                onChange={(e) => setOpenDossierPocSearch(e.target.value)}
                placeholder="Rechercher POC..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                <input value={openDossierPocForm.nom_complet} onChange={(e) => setOpenDossierPocForm((p) => ({ ...p, nom_complet: e.target.value }))} placeholder="Nom complet" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input value={openDossierPocForm.email} onChange={(e) => setOpenDossierPocForm((p) => ({ ...p, email: e.target.value }))} placeholder="Email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input value={openDossierPocForm.contact} onChange={(e) => setOpenDossierPocForm((p) => ({ ...p, contact: e.target.value }))} placeholder="Contact" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input value={openDossierPocForm.fonction} onChange={(e) => setOpenDossierPocForm((p) => ({ ...p, fonction: e.target.value }))} placeholder="Fonction" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button type="button" className="rounded-lg bg-gradient-to-r from-indigo-700 to-blue-600 px-4 py-2 text-sm font-semibold text-white hover:from-indigo-600 hover:to-blue-500 disabled:opacity-60" disabled={openDossierPocSaving} onClick={() => void saveOpenDossierPoc()}>
                  {openDossierEditingPoc ? 'Mettre à jour POC' : 'Ajouter POC'}
                </button>
              </div>
              <div className="overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100 text-left">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Nom</th>
                      <th className="px-3 py-2 font-semibold">Email</th>
                      <th className="px-3 py-2 font-semibold">Contact</th>
                      <th className="px-3 py-2 font-semibold">Fonction</th>
                      <th className="px-3 py-2 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openDossierPocRows
                      .filter((row) => {
                        const q = normalizeTextKey(openDossierPocSearch);
                        if (!q) return true;
                        return [row.nom_complet, row.email, row.contact, row.fonction]
                          .map((v) => normalizeTextKey(v))
                          .some((v) => v.includes(q));
                      })
                      .map((row) => (
                        <tr key={`open-poc-${row.id}`} className="border-t border-slate-200">
                          <td className="px-3 py-2">{String(row.nom_complet || '-')}</td>
                          <td className="px-3 py-2">{String(row.email || '-')}</td>
                          <td className="px-3 py-2">{String(row.contact || '-')}</td>
                          <td className="px-3 py-2">{String(row.fonction || '-')}</td>
                          <td className="px-3 py-2">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700 hover:bg-amber-50"
                                onClick={() => {
                                  setOpenDossierEditingPoc(row);
                                  setOpenDossierPocForm({
                                    nom_complet: String(row.nom_complet || ''),
                                    email: String(row.email || ''),
                                    contact: String(row.contact || ''),
                                    fonction: String(row.fonction || ''),
                                  });
                                }}
                              >
                                Modifier
                              </button>
                              <button
                                type="button"
                                className="rounded border border-rose-300 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                                onClick={() => void deleteOpenDossierPoc(row)}
                              >
                                Supprimer
                              </button>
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
    </div>
  );
};

const ClosingQueueCapture = () => (
  <div className="border border-slate-200 bg-white rounded-lg p-3 space-y-3">
    <div className="text-2xl font-semibold">Fiches de Contrôle</div>
    <div className="text-xs text-slate-500">Suivi des écarts entre prévisions et réalisations</div>
    <div className="grid grid-cols-1 md:grid-cols-5 gap-2 text-xs">
      <input className="border border-slate-200 rounded px-2 py-1.5 md:col-span-3" placeholder="N° dossier, FC, FF, client, service..." />
      <select className="border border-slate-200 rounded px-2 py-1.5"><option>Tous bureaux</option></select>
      <select className="border border-slate-200 rounded px-2 py-1.5"><option>Tous services</option></select>
    </div>
    <div className="border border-slate-200 rounded overflow-hidden">
      <table className="w-full table-fixed text-xs">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-2 py-2 text-left">N° Dossier</th>
            <th className="px-2 py-2 text-left">N° FC</th>
            <th className="px-2 py-2 text-left">N° FF</th>
            <th className="px-2 py-2 text-left">Client</th>
            <th className="px-2 py-2 text-left">Service</th>
            <th className="px-2 py-2 text-left">Gestionnaire</th>
            <th className="px-2 py-2 text-right">Prévu</th>
            <th className="px-2 py-2 text-right">Réel</th>
            <th className="px-2 py-2 text-right">Écart</th>
            <th className="px-2 py-2 text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-slate-200">
            <td className="px-2 py-2"><span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">DOM2026016021</span></td>
            <td className="px-2 py-2">FC2026010002</td>
            <td className="px-2 py-2">FF2026010048</td>
            <td className="px-2 py-2">US EMBASSY</td>
            <td className="px-2 py-2">Domestic</td>
            <td className="px-2 py-2">Franck Mwilu</td>
            <td className="px-2 py-2 text-right">0.00</td>
            <td className="px-2 py-2 text-right font-semibold">0.00</td>
            <td className="px-2 py-2 text-right">0.00</td>
            <td className="px-2 py-2 text-center">👁️ ✅</td>
          </tr>
          <tr className="border-t border-slate-200">
            <td className="px-2 py-2"><span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">CC12026010436</span></td>
            <td className="px-2 py-2">FC2026010001</td>
            <td className="px-2 py-2">FF2026010035</td>
            <td className="px-2 py-2">PAM</td>
            <td className="px-2 py-2">Custom Clearance Import</td>
            <td className="px-2 py-2">Lydie Ntisama</td>
            <td className="px-2 py-2 text-right">300.00</td>
            <td className="px-2 py-2 text-right font-semibold">300.00</td>
            <td className="px-2 py-2 text-right">0.00</td>
            <td className="px-2 py-2 text-center">👁️ ✅</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
);

const EmptyDataAnimation = ({ title }: { title: string }) => (
  <div className="border border-slate-200 bg-white rounded-lg p-8 min-h-[60vh] flex items-center justify-center">
    <div className="text-center space-y-3">
      <div className="relative mx-auto h-16 w-16">
        <div className="absolute inset-0 rounded-full border-4 border-slate-200" />
        <div className="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin" />
      </div>
      <div className="text-xl font-semibold text-slate-700">{title}</div>
      <div className="text-sm text-slate-500 animate-pulse">Aucune donnée</div>
    </div>
  </div>
);

export default function DossiersPage({
  activeMenu = 'dossiers-fiche-financiere-nouvelle',
  menuTitle = 'DOSSIERS',
  onMenuChange,
}: Props) {
  const isNouveauDossier = activeMenu === 'dossiers-nouveau-dossier';
  const isNewFinancial = activeMenu === 'dossiers-fiche-financiere-nouvelle';
  const isWaitingList = activeMenu === 'dossiers-fiche-financiere-attente-validation'
    || activeMenu === 'dossiers-fiche-financiere-attente-ouverture-dossier'
    || activeMenu === 'dossiers-ouvert-file-attente';
  const isDeliverMenu = activeMenu === 'dossiers-ouvert-a-livrer';
  const isBillingMenu = activeMenu === 'dossiers-ouvert-a-facturer';
  const isClosing = activeMenu === 'dossiers-ouvert-a-cloturer';

  const waitingTitleMap: Record<string, string> = {
    'dossiers-fiche-financiere-attente-validation': 'En attente Validation',
    'dossiers-fiche-financiere-attente-ouverture-dossier': 'En attente Ouverture dossier',
    'dossiers-ouvert-file-attente': "File d'attente dossier",
    'dossiers-ouvert-a-livrer': 'Dossiers ouvert - A livrer',
    'dossiers-ouvert-a-facturer': 'Dossiers ouvert - A facturer',
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 space-y-3">
      {isNewFinancial && <FinancialFormCapture />}
      {isNouveauDossier && (
        <FinancialListCapture
          title="Nouveau dossier"
          activeMenu={activeMenu}
          onMenuChange={onMenuChange}
          variant="nouveau-dossier"
        />
      )}
      {isWaitingList && (
        <FinancialListCapture
          title={waitingTitleMap[activeMenu] || 'En attente'}
          activeMenu={activeMenu}
          onMenuChange={onMenuChange}
        />
      )}
      {isDeliverMenu && <EmptyDataAnimation title="Dossiers ouvert - A livrer" />}
      {isBillingMenu && <EmptyDataAnimation title="Dossiers ouvert - A facturer" />}
      {isClosing && <EmptyDataAnimation title="Dossiers ouvert - A clôturer" />}
    </div>
  );
}
