import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock3, Expand, FileBarChart2, FileSpreadsheet, Globe2, Printer, RefreshCw, SunMoon, X } from 'lucide-react';
import Swal from 'sweetalert2';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { supabase } from '../services/supabase';
import * as XLSX from 'xlsx';
import CotationPreviewModal from '../components/CotationPreviewModal';
import CbmCalculationModal from '../components/CbmCalculationModal';
import { sendCotationNotification } from '../services/cotationNotificationService';
import { usePermission } from '../hooks/usePermission';
import { useAuth } from '../contexts/AuthContext';

interface DashboardProps {
  activeMenu?: string;
  menuTitle?: string;
  onMenuChange?: (menu: string) => void;
}

type CotationRow = {
  id?: number | string;
  code?: string;
  Region?: string;
  region?: string;
  statut?: string;
  client?: string;
  gestionnaire_cotation?: string;
  date_reception?: string;
  created_at?: string;
  deadline?: string;
  hasfile?: string;
  headers?: string | null;
  debours?: string | null;
  prestations?: string | null;
  note?: string | null;
  [key: string]: any;
};

type StoredQuotationLine = {
  id?: number | string;
  category?: string;
  category_fr?: string;
  category_en?: string;
  designation?: string;
  designation_en?: string;
  unit?: string;
  uomSymbol?: string;
  hasVat?: boolean;
  qty?: number;
  up?: number;
  totalHt?: number;
  vat?: number;
  ttc?: number;
  upBuy?: number;
  buy?: number;
  vatBuy?: number;
  marge?: number;
  linkedHeader?: string;
  terminalIds?: number[];
  orderInCotation?: number;
};

type Financial = {
  vente: number;
  achat: number;
  marge: number;
};

type MonthlyModalState = {
  month: string;
  monthIndex: number;
};

type CardModalState = {
  title: string;
  rows: Array<{
    row: CotationRow;
    financial: Financial;
    date: Date | null;
  }>;
};

type DashboardQuotationDetailLine = {
  id?: number | string;
  category: string;
  designation: string;
  unit: string;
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

type DashboardHeaderItem = {
  id?: number | string;
  designation_fr: string;
  designation_en?: string;
  type_du_champs?: string;
  option?: string;
  value?: string;
};

type DashboardNoteSection = {
  type: string;
  notes: string[];
};

type ValidationAgentOption = {
  id: number;
  name: string;
  email: string;
};

const monthLabels = ['Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aout', 'Sep', 'Oct', 'Nov', 'Dec'];
const DUPLICATE_PREFILL_STORAGE_KEY = 'sgl_cotation_duplicate_prefill_v1';
const monthOptions = [
  { value: 'all', label: 'Tous' },
  ...monthLabels.map((label, idx) => ({ value: String(idx), label })),
];

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

const getDisplayStatusLabel = (status?: string) => {
  const raw = String(status || 'Draft');
  const key = normalize(raw);
  if (key.includes('en attente validation niveau 1')) return '1er validation';
  if (key.includes('en attente validation niveau 2')) return '2eme validation';
  return raw;
};

const parseClientName = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return 'Client non renseigne';
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'client_name' in parsed) {
      return String((parsed as { client_name?: string }).client_name || raw);
    }
    return raw;
  } catch {
    return raw;
  }
};

const parseClientField = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    return {};
  } catch {
    return {};
  }
};

const parsePocFromClient = (value?: string | null) => {
  const parsed = parseClientField(value);
  return {
    poc_email: String(parsed.poc_email || '').trim() || undefined,
  };
};

const parseDate = (row: CotationRow) => {
  const raw = String(row.date_reception || row.created_at || '').trim();
  if (!raw) return null;

  const direct = new Date(raw);
  if (!Number.isNaN(direct.getTime())) return direct;

  // Supporte formats type: "29/04/2026 11:41:00" ou "29-04-2026 11:41"
  const match = raw.match(
    /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/,
  );
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  const yearRaw = Number(match[3]);
  const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;
  const hour = Number(match[4] || 0);
  const minute = Number(match[5] || 0);
  const second = Number(match[6] || 0);

  const parsed = new Date(year, month, day, hour, minute, second);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const parseStoredQuotationLines = (raw?: string | null): StoredQuotationLine[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    const unpacked = Array.isArray(parsed)
      ? parsed.flatMap((entry: any) => (Array.isArray(entry?.items) ? entry.items : [entry]))
      : [];
    return unpacked.map((item: any) => ({
      id: item?.id,
      category: String(item?.category || 'Sans categorie'),
      category_fr: item?.category_fr ? String(item.category_fr) : undefined,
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
    }));
  } catch {
    return [];
  }
};

const parseStoredHeaders = (rawHeaders: unknown): DashboardHeaderItem[] => {
  if (!rawHeaders) return [];
  try {
    const parsed = typeof rawHeaders === 'string' ? JSON.parse(rawHeaders) : rawHeaders;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item: any) => ({
        id: item?.id,
        designation_fr: String(item?.designation_fr || item?.designation_en || '').trim(),
        designation_en: item?.designation_en ? String(item.designation_en).trim() : '',
        type_du_champs: item?.type_du_champs ? String(item.type_du_champs).trim() : '',
        option: item?.option ? String(item.option).trim() : '',
        value: item?.value != null ? String(item.value) : '',
      }))
      .filter((item) => item.designation_fr);
  } catch {
    return [];
  }
};

const parseCotationNoteSections = (value?: string | null): DashboardNoteSection[] => {
  const raw = String(value || '').trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry: any) => ({
        type: String(entry?.type || '').trim(),
        notes: Array.isArray(entry?.notes) ? entry.notes.map((n: any) => String(n || '').trim()).filter(Boolean) : [],
      }))
      .filter((entry) => entry.type && entry.notes.length > 0);
  } catch {
    return [];
  }
};

const getRowFinancials = (row: CotationRow): Financial => {
  const lines = [...parseStoredQuotationLines(row.debours), ...parseStoredQuotationLines(row.prestations)];
  const vente = lines.reduce((sum, line) => {
    const qty = Number.isFinite(line.qty) ? Number(line.qty) : 0;
    const up = Number.isFinite(line.up) ? Number(line.up) : 0;
    const totalHt = Number.isFinite(line.totalHt) && Number(line.totalHt) > 0 ? Number(line.totalHt) : qty * up;
    const vat = Number.isFinite(line.vat) ? Number(line.vat) : 0;
    const ttc = Number.isFinite(line.ttc) && Number(line.ttc) > 0 ? Number(line.ttc) : totalHt + vat;
    return sum + ttc;
  }, 0);
  const achat = lines.reduce((sum, line) => {
    const qty = Number.isFinite(line.qty) ? Number(line.qty) : 0;
    const upBuy = Number.isFinite(line.upBuy) ? Number(line.upBuy) : 0;
    const buy = Number.isFinite(line.buy) && Number(line.buy) > 0 ? Number(line.buy) : qty * upBuy;
    const vatBuy = Number.isFinite(line.vatBuy) ? Number(line.vatBuy) : 0;
    return sum + buy + vatBuy;
  }, 0);
  return { vente, achat, marge: vente - achat };
};

const getStatusGroup = (status?: string) => {
  const key = normalize(String(status || ''));
  if (!key) return 'todo';
  if (key.includes('rej')) return 'rejetee';
  if (key.includes('annul') || key.includes('cancel')) return 'annulee';
  if (key.includes('gagn') || key.includes('won')) return 'gagnee';
  if (key.includes('valid') || key.includes('soumis')) return 'validee';
  if (key.includes('attente') || key.includes('pending')) return 'pending';
  if (key.includes('todo') || key.includes('to do') || key.includes('draft')) return 'todo';
  return 'autre';
};

const isTemplateStatus = (status?: string) => normalize(String(status || '')) === 'template';

const parseStoredFiles = (value?: string) => {
  if (!value) return [] as string[];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
};

const isStructuredColumnEmpty = (value: unknown): boolean => {
  if (value == null) return true;
  const raw = String(value).trim();
  if (!raw || raw === 'null' || raw === 'undefined') return true;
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

const parsePreviewDetailLines = (row: CotationRow): DashboardQuotationDetailLine[] => {
  const toLine = (item: StoredQuotationLine, index: number): DashboardQuotationDetailLine => {
    const qty = Number(item.qty || 0);
    const up = Number(item.up || 0);
    const totalHt = Number(item.totalHt || qty * up);
    const vat = Number(item.vat || 0);
    const ttc = Number(item.ttc || totalHt + vat);
    const upBuy = Number(item.upBuy || 0);
    const buy = Number(item.buy || qty * upBuy);
    const vatBuy = Number(item.vatBuy || 0);
    return {
      id: item.id ?? index,
      category: String(item.category || item.category_fr || 'Sans categorie'),
      designation: String(item.designation || '-'),
      unit: String(item.unit || '-'),
      hasVat: Boolean(item.hasVat ?? vat > 0),
      qty,
      up,
      totalHt,
      vat,
      ttc,
      upBuy,
      buy,
      vatBuy,
      marge: Number(item.marge || ttc - (buy + vatBuy)),
      linkedHeader: item.linkedHeader,
      terminalIds: Array.isArray(item.terminalIds) ? item.terminalIds : [],
    };
  };
  const lines = [...parseStoredQuotationLines(row.debours), ...parseStoredQuotationLines(row.prestations)];
  return lines.map((line, index) => toLine(line, index));
};

function Dashboard({ menuTitle = 'Dashboard', onMenuChange }: DashboardProps) {
  const { hasPermission } = usePermission();
  const { agent } = useAuth();
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, index) => currentYear - index);
  const [rows, setRows] = useState<CotationRow[]>([]);
  const [regions, setRegions] = useState<string[]>(['Global']);
  const [loading, setLoading] = useState(false);
  const [monthlyModal, setMonthlyModal] = useState<MonthlyModalState | null>(null);
  const [cardModal, setCardModal] = useState<CardModalState | null>(null);
  const [topClientsModalOpen, setTopClientsModalOpen] = useState(false);
  const [topClientsModalRegion, setTopClientsModalRegion] = useState('all');
  const [topClientsModalMonth, setTopClientsModalMonth] = useState('all');
  const [topClientsModalYear, setTopClientsModalYear] = useState(currentYear);
  const [selectedTopClient, setSelectedTopClient] = useState<string>('');
  const [monthlyModalRegion, setMonthlyModalRegion] = useState('all');
  const [cardModalRegion, setCardModalRegion] = useState('all');
  const topClientsModalRef = useRef<HTMLDivElement | null>(null);
  const [agentNameByEmail, setAgentNameByEmail] = useState<Record<string, string>>({});
  const [previewRow, setPreviewRow] = useState<CotationRow | null>(null);
  const [previewHydratedRow, setPreviewHydratedRow] = useState<CotationRow | null>(null);
  const [previewCargoHeaders, setPreviewCargoHeaders] = useState<DashboardHeaderItem[]>([]);
  const [previewQuotationDetails, setPreviewQuotationDetails] = useState<DashboardQuotationDetailLine[]>([]);
  const [loadingPreviewDetails, setLoadingPreviewDetails] = useState(false);
  const [previewEditMode, setPreviewEditMode] = useState(false);
  const [savingPreviewCotation, setSavingPreviewCotation] = useState(false);
  const [duplicatingPreviewCotation, setDuplicatingPreviewCotation] = useState(false);
  const [showCbmModal, setShowCbmModal] = useState(false);
  const [cbmRows, setCbmRows] = useState<Array<{ length: string; width: string; height: string; colis: string; poidsBrut: string }>>([
    { length: '', width: '', height: '', colis: '1', poidsBrut: '0' },
  ]);
  const [showSubmitValidationPanel, setShowSubmitValidationPanel] = useState(false);
  const [loadingValidationAgents, setLoadingValidationAgents] = useState(false);
  const [submittingWithValidation, setSubmittingWithValidation] = useState(false);
  const [commercialValidators, setCommercialValidators] = useState<ValidationAgentOption[]>([]);
  const [dgValidators, setDgValidators] = useState<ValidationAgentOption[]>([]);
  const [selectedCommercialValidatorId, setSelectedCommercialValidatorId] = useState<number | null>(null);
  const [selectedDgValidatorId, setSelectedDgValidatorId] = useState<number | null>(null);

  const [activeRegion, setActiveRegion] = useState('Global');
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [cardsViewMode, setCardsViewMode] = useState<'global' | 'services'>('global');
  const [allServices, setAllServices] = useState<string[]>([]);

  const hasAnyCotationPermission = (action: string) =>
    hasPermission('ao-cotations', action) ||
    hasPermission('ao-cotation', action) ||
    hasPermission('paramettre', action);
  const canViewOwnCotations = hasAnyCotationPermission('voir_mes_cotations');
  const canViewRegionCotations = hasAnyCotationPermission('voir_cotations_region');
  const canViewAllCotations = hasAnyCotationPermission('voir_toutes_cotations');

  const canUpdateCotation = hasAnyCotationPermission('modifier') || hasAnyCotationPermission('mettre_a_jour');
  const canSubmitCotation = hasAnyCotationPermission('soumettre') || hasAnyCotationPermission('creer');
  const canDuplicateCotation = hasAnyCotationPermission('dupliquer');
  const canValidateLevel1Cotation = hasAnyCotationPermission('valider_niveau_1');
  const canValidateLevel2Cotation = hasAnyCotationPermission('valider_niveau_2');
  const canValidateCotation = canValidateLevel1Cotation || canValidateLevel2Cotation;
  const canRejectCotation = hasAnyCotationPermission('annuler');
  const canMarkWon = hasAnyCotationPermission('marquer_gagne');
  const activePreviewRow = previewHydratedRow || previewRow;
  const extractValidatorEmail = (raw: unknown): string => {
    if (!raw) return '';
    if (typeof raw === 'object') {
      return String((raw as { email?: string }).email || '').trim().toLowerCase();
    }
    const text = String(raw).trim();
    if (!text) return '';
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        return String((parsed as { email?: string }).email || '').trim().toLowerCase();
      }
    } catch {
      // Keep fallback below for legacy plain-text email values.
    }
    return text.toLowerCase();
  };
  const isRejectedStatus = (value?: string) => {
    const statusKey = normalize(String(value || ''));
    return statusKey.includes('rej') || statusKey.includes('annul');
  };
  const isPendingValidationStatus = (value?: string) => {
    const statusKey = normalize(String(value || ''));
    return (
      statusKey.includes(normalize('en attente validation niveau 1')) ||
      statusKey.includes(normalize('en attente validation niveau 2'))
    );
  };
  const isAwaitingValidationForReject = (value?: string) => {
    const statusKey = normalize(String(value || ''));
    return (
      statusKey.includes(normalize('en attente validation')) ||
      (statusKey.includes('attente') && statusKey.includes('validation'))
    );
  };
  const isValidatedStatus = (value?: string) => {
    const statusKey = normalize(String(value || ''));
    return (
      statusKey === normalize('validee') ||
      statusKey === normalize('validée') ||
      statusKey.includes(normalize('soumise'))
    );
  };
  const canMutateCotation = (row?: CotationRow | null) => {
    if (!row) return false;
    if (isRejectedStatus(row.statut)) return true;
    if (!canUpdateCotation) return false;
    if (!isPendingValidationStatus(row.statut)) return true;
    const statusKey = normalize(String(row.statut || ''));
    const currentUserEmail = String(agent?.email || '').trim().toLowerCase();
    if (!currentUserEmail) return false;
    if (statusKey.includes(normalize('en attente validation niveau 1'))) {
      const level1ValidatorEmail = extractValidatorEmail((row as any).validation_commercial);
      return Boolean(level1ValidatorEmail) && level1ValidatorEmail === currentUserEmail;
    }
    const level2ValidatorEmail = extractValidatorEmail((row as any).validation_dg);
    return Boolean(level2ValidatorEmail) && level2ValidatorEmail === currentUserEmail;
  };
  const canCurrentUserActAsSelectedValidator = (row?: CotationRow | null): boolean => {
    if (!row) return false;
    const statusKey = normalize(String(row.statut || ''));
    const currentUserEmail = String(agent?.email || '').trim().toLowerCase();
    if (!currentUserEmail) return false;
    const isPendingLevel1 = statusKey.includes(normalize('en attente validation niveau 1'));
    if (isPendingLevel1 && canValidateLevel2Cotation) return true;
    if (isPendingLevel1) {
      if (!canValidateLevel1Cotation) return false;
      const level1ValidatorEmail = extractValidatorEmail((row as any).validation_commercial);
      return Boolean(level1ValidatorEmail) && level1ValidatorEmail === currentUserEmail;
    }
    if (statusKey.includes(normalize('en attente validation niveau 2'))) {
      if (!canValidateLevel2Cotation) return false;
      const level2ValidatorEmail = extractValidatorEmail((row as any).validation_dg);
      return Boolean(level2ValidatorEmail) && level2ValidatorEmail === currentUserEmail;
    }
    return false;
  };
  const canCurrentUserValidateRow = (row?: CotationRow | null): boolean => {
    if (!row || !canCurrentUserActAsSelectedValidator(row)) return false;
    const statusKey = normalize(String(row.statut || ''));
    if (statusKey.includes(normalize('en attente validation niveau 1'))) {
      return canValidateLevel1Cotation || canValidateLevel2Cotation;
    }
    if (statusKey.includes(normalize('en attente validation niveau 2'))) {
      return canValidateLevel2Cotation;
    }
    return false;
  };
  const canPreviewUpdate = Boolean(activePreviewRow && canMutateCotation(activePreviewRow));
  const canPreviewSubmit = Boolean(
    activePreviewRow &&
      canSubmitCotation &&
      canMutateCotation(activePreviewRow) &&
      !isPendingValidationStatus(activePreviewRow.statut) &&
      !isValidatedStatus(activePreviewRow.statut) &&
      !isRejectedStatus(activePreviewRow.statut)
  );
  const canPreviewDuplicate = Boolean(activePreviewRow && canDuplicateCotation && canMutateCotation(activePreviewRow));
  const canPreviewValidate = Boolean(activePreviewRow && canCurrentUserValidateRow(activePreviewRow));
  const canPreviewReject = Boolean(
    activePreviewRow &&
      canRejectCotation &&
      isAwaitingValidationForReject(activePreviewRow.statut) &&
      canCurrentUserActAsSelectedValidator(activePreviewRow)
  );
  const canPreviewRejectHistory = Boolean(
    activePreviewRow &&
      canCurrentUserActAsSelectedValidator(activePreviewRow) &&
      String(activePreviewRow.rejet || '').trim()
  );
  const canPreviewShowWon = Boolean(activePreviewRow && canMarkWon && isValidatedStatus(activePreviewRow.statut));
  const showPreviewFooter = canPreviewUpdate;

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
    const toBool = (value: unknown) => value === true || value === 1 || String(value || '').trim().toLowerCase() === 'true' || String(value || '').trim() === '1';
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

  const applySimpleCbmToHeaders = () => {
    const totals = cbmRows.reduce(
      (acc, row) => {
        const l = Number(String(row.length || '').replace(',', '.'));
        const w = Number(String(row.width || '').replace(',', '.'));
        const h = Number(String(row.height || '').replace(',', '.'));
        const colis = Number(String(row.colis || '').replace(',', '.'));
        const brut = Number(String(row.poidsBrut || '').replace(',', '.'));
        if (Number.isFinite(l) && Number.isFinite(w) && Number.isFinite(h) && Number.isFinite(colis) && colis > 0) {
          acc.volume += (l * w * h * colis) / 1_000_000;
        }
        if (Number.isFinite(brut)) acc.brut += brut;
        return acc;
      },
      { volume: 0, brut: 0 }
    );
    const net = totals.volume * 167;
    setPreviewCargoHeaders((prev) =>
      prev.map((header) => {
        const key = normalize(String(header.designation_fr || header.designation_en || ''));
        if (key.includes('volume') || key.includes('cbm')) return { ...header, value: String(Number(totals.volume.toFixed(4))) };
        if (key.includes('poids brut') || key.includes('gross')) return { ...header, value: String(Number(totals.brut.toFixed(4))) };
        if (key.includes('poids net') || key.includes('net')) return { ...header, value: String(Number(net.toFixed(4))) };
        return header;
      })
    );
    setShowCbmModal(false);
  };

  useEffect(() => {
    if (!previewRow) {
      setPreviewHydratedRow(null);
      setPreviewCargoHeaders([]);
      setPreviewQuotationDetails([]);
      setLoadingPreviewDetails(false);
      setPreviewEditMode(false);
      return;
    }

    let cancelled = false;
    const normalizeKey = (value?: string) =>
      String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const loadPreviewData = async () => {
      setLoadingPreviewDetails(true);
      try {
        let fullRow: CotationRow = previewRow;
        if (previewRow.id != null || previewRow.code) {
          const byId = previewRow.id != null
            ? await supabase.from('cotation').select('*').eq('id', previewRow.id).maybeSingle()
            : { data: null, error: null } as any;
          if (byId?.data) {
            fullRow = byId.data as CotationRow;
          } else if (previewRow.code) {
            const byCode = await supabase.from('cotation').select('*').eq('code', previewRow.code).limit(1).maybeSingle();
            if (byCode.data) fullRow = byCode.data as CotationRow;
          }
        }
        if (cancelled) return;
        setPreviewHydratedRow(fullRow);

        const storedHeaders = parseStoredHeaders(fullRow.headers);
        const storedLines = parsePreviewDetailLines(fullRow);
        let nextHeaders = storedHeaders;
        let nextLines = storedLines;

        if (nextHeaders.length === 0) {
          const modeKey = normalizeKey(String(fullRow['mode de transport'] || ''));
          const serviceKey = String(fullRow.service_vendu || '').trim().toLowerCase();
          const { data: headersRows } = await supabase
            .from('headers')
            .select('id, designation_fr, designation_en, service, "Type du champs", option, "Mode transport"')
            .order('id', { ascending: true });
          nextHeaders = (headersRows || [])
            .filter((row: any) => {
              const rowMode = normalizeKey(String(row['Mode transport'] || ''));
              const rowService = String(row.service || '').trim().toLowerCase();
              const modeMatch = !modeKey || !rowMode || rowMode === modeKey || rowMode.includes(modeKey) || modeKey.includes(rowMode);
              const serviceMatch = !serviceKey || !rowService || rowService === serviceKey;
              return modeMatch || serviceMatch;
            })
            .map((row: any) => ({
              id: row.id,
              designation_fr: String(row.designation_fr || row.designation_en || '').trim(),
              designation_en: String(row.designation_en || '').trim(),
              type_du_champs: String(row['Type du champs'] || 'Zone de saisie').trim(),
              option: String(row.option || '').trim(),
              value: '',
            }));
        }

        if (nextLines.length === 0 && isStructuredColumnEmpty(fullRow.debours) && isStructuredColumnEmpty(fullRow.prestations)) {
          const modeKey = normalizeKey(String(fullRow['mode de transport'] || ''));
          const mouvementKey = normalizeKey(String(fullRow.mouvement || ''));
          const { data: libelles } = await supabase.from('libelle').select('*').order('id', { ascending: true });
          nextLines = (libelles || [])
            .filter((row: any) => {
              const rowMode = normalizeKey(String(row.mode_transport || ''));
              const rowMouvement = normalizeKey(String(row.mouvement || ''));
              const modeMatch = !modeKey || !rowMode || rowMode === modeKey || rowMode.includes(modeKey) || modeKey.includes(rowMode);
              const mouvementMatch = !mouvementKey || !rowMouvement || rowMouvement === mouvementKey || rowMouvement.includes(mouvementKey) || mouvementKey.includes(rowMouvement);
              return modeMatch && mouvementMatch;
            })
            .map((row: any, index: number) => {
              const qty = 1;
              const up = Number(row.montant_vente || 0);
              const upBuy = Number(row.montant_achat || 0);
              const totalHt = qty * up;
              const hasVat = Boolean(row.tva);
              const vat = hasVat ? totalHt * 0.16 : 0;
              const buy = qty * upBuy;
              const vatBuy = hasVat ? buy * 0.16 : 0;
              const ttc = totalHt + vat;
              return {
                id: row.id ?? index,
                category: String(row.Categorie || 'Sans categorie'),
                designation: String(row.charge || '-'),
                unit: String(row.uom || '-'),
                hasVat,
                qty,
                up,
                totalHt,
                vat,
                ttc,
                upBuy,
                buy,
                vatBuy,
                marge: ttc - (buy + vatBuy),
                linkedHeader: String(row.linkedheader || '').trim() || undefined,
                terminalIds: [],
              } as DashboardQuotationDetailLine;
            });
        }

        if (!cancelled) {
          setPreviewCargoHeaders(nextHeaders);
          setPreviewQuotationDetails(nextLines);
        }
      } finally {
        if (!cancelled) setLoadingPreviewDetails(false);
      }
    };

    void loadPreviewData();
    return () => {
      cancelled = true;
    };
  }, [previewRow]);

  const getNextCotationCode = async () => {
    const currentYear = String(new Date().getFullYear()).slice(-2);
    const pattern = new RegExp(`^SGL-(\\d+)-${currentYear}$`, 'i');
    let maxSequence = 0;
    const { data } = await supabase
      .from('cotation')
      .select('code')
      .ilike('code', `SGL-%-${currentYear}`)
      .order('id', { ascending: false })
      .limit(5000);
    (data || []).forEach((row: any) => {
      const match = String(row?.code || '').match(pattern);
      if (!match) return;
      const seq = Number(match[1] || 0);
      if (seq > maxSequence) maxSequence = seq;
    });
    const nextSequence = String(maxSequence + 1).padStart(4, '0');
    return `SGL-${nextSequence}-${currentYear}`;
  };

  const handleDuplicatePreview = async () => {
    const row = previewHydratedRow || previewRow;
    if (!row) return;
    if (!canPreviewDuplicate) {
      Swal.fire('Acces refuse', 'Vous ne pouvez pas dupliquer cette cotation.', 'warning');
      return;
    }
    setDuplicatingPreviewCotation(true);
    try {
      const nextCode = await getNextCotationCode();
      const payload = {
        ...row,
        code: nextCode,
        date_reception: new Date().toISOString(),
        hasfile: '',
        duplicate_source: 'dashboard',
      };
      sessionStorage.setItem(DUPLICATE_PREFILL_STORAGE_KEY, JSON.stringify(payload));
      onMenuChange?.('ao-cotations-nouvelle');
    } finally {
      setDuplicatingPreviewCotation(false);
    }
  };

  const handleSavePreview = async () => {
    const row = previewHydratedRow || previewRow;
    if (!row?.id) return;
    if (!canMutateCotation(row)) {
      Swal.fire('Acces refuse', 'Vous ne pouvez pas mettre a jour cette cotation.', 'warning');
      return;
    }
    setSavingPreviewCotation(true);
    try {
      const serializeLine = (line: DashboardQuotationDetailLine, orderInCotation: number) => ({
        id: line.id,
        category: line.category || 'Sans categorie',
        designation: line.designation,
        unit: line.unit,
        hasVat: Boolean(line.hasVat),
        qty: Number(line.qty || 0),
        up: Number(line.up || 0),
        totalHt: Number(line.totalHt || 0),
        vat: Number(line.vat || 0),
        ttc: Number(line.ttc || 0),
        upBuy: Number(line.upBuy || 0),
        buy: Number(line.buy || 0),
        vatBuy: Number(line.vatBuy || 0),
        marge: Number(line.marge || 0),
        linkedHeader: line.linkedHeader,
        terminalIds: Array.isArray(line.terminalIds) ? line.terminalIds : [],
        orderInCotation,
      });
      const grouped = Object.entries(
        previewQuotationDetails.reduce<Record<string, ReturnType<typeof serializeLine>[]>>((acc, line, index) => {
          const key = String(line.category || 'Sans categorie');
          if (!acc[key]) acc[key] = [];
          acc[key].push(serializeLine(line, index));
          return acc;
        }, {})
      ).map(([category, items]) => ({ category, items }));
      const headersJson = JSON.stringify(
        previewCargoHeaders.map((item) => ({
          id: item.id ?? null,
          designation_fr: item.designation_fr || null,
          designation_en: item.designation_en || null,
          type_du_champs: item.type_du_champs || null,
          option: item.option || null,
          value: item.value || null,
        }))
      );
      const detailsJson = JSON.stringify(grouped);
      const { error } = await supabase
        .from('cotation')
        .update({
          headers: headersJson,
          debours: detailsJson,
          prestations: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      if (error) throw error;
      setPreviewHydratedRow((prev) => (prev ? { ...prev, headers: headersJson, debours: detailsJson, prestations: null } : prev));
      setRows((prev) => prev.map((item) => (String(item.id) === String(row.id) ? { ...item, headers: headersJson, debours: detailsJson, prestations: null } : item)));
      setPreviewEditMode(false);
      Swal.fire('Succes', 'Cotation sauvegardee.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Sauvegarde impossible.', 'error');
    } finally {
      setSavingPreviewCotation(false);
    }
  };

  const openSubmitValidationPanel = async () => {
    const row = previewHydratedRow || previewRow;
    if (!row?.id) return;
    if (!canPreviewSubmit) {
      Swal.fire('Acces refuse', 'Vous ne pouvez pas soumettre cette cotation.', 'warning');
      return;
    }
    setShowSubmitValidationPanel(true);
    setLoadingValidationAgents(true);
    try {
      const { data, error } = await supabase
        .from('AGENTS')
        .select('ID, Nom, email, permission, permission_cotation, statut')
        .eq('statut', 'Actif')
        .order('Nom', { ascending: true });
      if (error) throw error;
      const COTATION_VALIDATION_MENUS = ['ao-cotations', 'ao-cotation', 'paramettre'];
      const lvl1 = (data || [])
        .filter((item: any) =>
          permissionAllowsAny(item.permission_cotation || item.permission, COTATION_VALIDATION_MENUS, ['valider_niveau_1'])
        )
        .map((item: any) => ({ id: Number(item.ID), name: String(item.Nom || item.email || ''), email: String(item.email || '').trim() }))
        .filter((item) => item.id > 0 && item.email);
      const lvl2 = (data || [])
        .filter((item: any) =>
          permissionAllowsAny(item.permission_cotation || item.permission, COTATION_VALIDATION_MENUS, ['valider_niveau_2'])
        )
        .map((item: any) => ({ id: Number(item.ID), name: String(item.Nom || item.email || ''), email: String(item.email || '').trim() }))
        .filter((item) => item.id > 0 && item.email);
      setCommercialValidators(lvl1);
      setDgValidators(lvl2);
      setSelectedCommercialValidatorId(lvl1[0]?.id ?? null);
      setSelectedDgValidatorId(lvl2[0]?.id ?? null);
    } catch (error: any) {
      setShowSubmitValidationPanel(false);
      Swal.fire('Erreur', error?.message || 'Chargement validateurs impossible.', 'error');
    } finally {
      setLoadingValidationAgents(false);
    }
  };

  const submitPreviewWithValidation = async () => {
    const row = previewHydratedRow || previewRow;
    if (!row?.id) return;
    if (!canPreviewSubmit) {
      Swal.fire('Acces refuse', 'Vous ne pouvez pas soumettre cette cotation.', 'warning');
      return;
    }
    if (!selectedCommercialValidatorId || !selectedDgValidatorId) {
      Swal.fire('Info', 'Sélectionnez un validateur pour chaque niveau.', 'info');
      return;
    }
    const level1 = commercialValidators.find((item) => item.id === selectedCommercialValidatorId);
    const level2 = dgValidators.find((item) => item.id === selectedDgValidatorId);
    if (!level1 || !level2) return;
    setSubmittingWithValidation(true);
    try {
      const { error } = await supabase
        .from('cotation')
        .update({
          statut: 'En attente validation niveau 1',
          validation_commercial: JSON.stringify({ email: level1.email }),
          validation_dg: JSON.stringify({ email: level2.email }),
          updated_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      if (error) throw error;
      setPreviewHydratedRow((prev) =>
        prev
          ? {
              ...prev,
              statut: 'En attente validation niveau 1',
              validation_commercial: JSON.stringify({ email: level1.email }),
              validation_dg: JSON.stringify({ email: level2.email }),
            }
          : prev
      );
      setRows((prev) =>
        prev.map((item) =>
          String(item.id) === String(row.id)
            ? {
                ...item,
                statut: 'En attente validation niveau 1',
                validation_commercial: JSON.stringify({ email: level1.email }),
                validation_dg: JSON.stringify({ email: level2.email }),
              }
            : item
        )
      );
      const financial = getRowFinancials(row);
      void sendCotationNotification({
        eventType: 'soumission',
        cotationId: row.id,
        cotationCode: String(row.code || ''),
        statut: 'En attente validation niveau 1',
        client: parseClientName(row.client),
        scope: String((row as any).Scope || (row as any).scope || ''),
        gestionnaire: String(row.gestionnaire_cotation || ''),
        modeTransport: String((row as any)['mode de transport'] || ''),
        referenceEmail: String((row as any)['Réference mail'] || ''),
        vente: financial.vente,
        achat: financial.achat,
        marge: financial.marge,
        margePct: financial.vente > 0 ? (financial.marge / financial.vente) * 100 : 0,
        actorEmail: String(agent?.email || ''),
        actorName: String(agent?.Nom || agent?.email || ''),
        managerEmail: String(row.gestionnaire_cotation || ''),
        validatorLevel1Email: level1.email,
        validatorLevel2Email: level2.email,
        submissionTime: new Date().toISOString(),
        recipients: [level1.email, level2.email],
      }).catch((error) => {
        console.warn('Notification email dashboard non envoyee:', error);
      });
      setShowSubmitValidationPanel(false);
      Swal.fire('Succes', 'Cotation soumise en attente de validation niveau 1.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Soumission impossible.', 'error');
    } finally {
      setSubmittingWithValidation(false);
    }
  };

  const withValidationDateTime = (raw: unknown) => {
    const nowIso = new Date().toISOString();
    if (!raw) return JSON.stringify({ validated_at: nowIso });
    if (typeof raw === 'object' && raw !== null) {
      return JSON.stringify({ ...(raw as Record<string, unknown>), validated_at: nowIso });
    }
    const text = String(raw).trim();
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        return JSON.stringify({ ...(parsed as Record<string, unknown>), validated_at: nowIso });
      }
    } catch {
      // fallback below
    }
    return JSON.stringify({ email: text, validated_at: nowIso });
  };

  const parseRejectionHistory = (raw: unknown): Array<{ rejected_at?: string; validator_email?: string; validator_name?: string; reason?: string }> => {
    if (!raw) return [];
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const validatePreviewRow = async () => {
    const row = previewHydratedRow || previewRow;
    if (!row?.id) return;
    const statusKey = normalize(String(row.statut || ''));
    const isLevel1 = statusKey.includes(normalize('en attente validation niveau 1'));
    const isLevel2 = statusKey.includes(normalize('en attente validation niveau 2'));
    if (!isLevel1 && !isLevel2) {
      Swal.fire('Info', "Cette cotation n'est pas en attente de validation.", 'info');
      return;
    }
    if (!canCurrentUserActAsSelectedValidator(row)) {
      Swal.fire('Info', "Vous n'etes pas le validateur selectionne pour cette etape.", 'info');
      return;
    }
    const canLevel2OverrideAtLevel1 = isLevel1 && canValidateLevel2Cotation;
    if (isLevel1 && !canValidateLevel1Cotation && !canLevel2OverrideAtLevel1) {
      Swal.fire('Info', "Vous n'avez pas la permission de valider cette etape.", 'info');
      return;
    }
    if (isLevel2 && !canValidateLevel2Cotation) {
      Swal.fire('Info', "Vous n'avez pas la permission de valider le niveau 2.", 'info');
      return;
    }
    const nextStatus = isLevel2 || canLevel2OverrideAtLevel1 ? 'Validée' : 'En attente validation niveau 2';
    const validationPatch: Record<string, unknown> = (isLevel2 || canLevel2OverrideAtLevel1)
      ? { validation_dg: withValidationDateTime((row as any).validation_dg) }
      : { validation_commercial: withValidationDateTime((row as any).validation_commercial) };
    const { error } = await supabase
      .from('cotation')
      .update({ statut: nextStatus, ...validationPatch, updated_at: new Date().toISOString() })
      .eq('id', row.id);
    if (error) {
      Swal.fire('Erreur', error.message || 'Validation impossible.', 'error');
      return;
    }
    setPreviewHydratedRow((prev) => (prev ? { ...prev, ...validationPatch, statut: nextStatus } : prev));
    setRows((prev) => prev.map((item) => (String(item.id) === String(row.id) ? { ...item, ...validationPatch, statut: nextStatus } : item)));
    void sendCotationNotification({
      eventType: 'validation',
      cotationId: row.id,
      cotationCode: String(row.code || ''),
      statut: nextStatus,
      client: parseClientName(row.client),
      scope: String((row as any).Scope || (row as any).scope || ''),
      gestionnaire: String(row.gestionnaire_cotation || ''),
      modeTransport: String((row as any)['mode de transport'] || ''),
      referenceEmail: String((row as any)['Réference mail'] || ''),
      actorEmail: String(agent?.email || ''),
      actorName: String(agent?.Nom || agent?.email || ''),
      validationTime: new Date().toISOString(),
      recipients: [String(row.gestionnaire_cotation || '')].filter(Boolean),
    }).catch((err) => console.warn('Notification validation dashboard non envoyee:', err));
    Swal.fire('Succes', `Cotation passee en ${nextStatus}.`, 'success');
  };

  const submitPreviewRejection = async (reason: string) => {
    const row = previewHydratedRow || previewRow;
    if (!row?.id) return;
    const nextReason = String(reason || '').trim();
    if (!nextReason) return;
    const existingHistory = parseRejectionHistory((row as any).rejet);
    const nextEntry = {
      rejected_at: new Date().toISOString(),
      validator_email: String(agent?.email || ''),
      validator_name: String(agent?.Nom || agent?.email || ''),
      reason: nextReason,
    };
    const nextRejet = JSON.stringify([...existingHistory, nextEntry]);
    const { error } = await supabase
      .from('cotation')
      .update({
        statut: 'Rejetée',
        rejet: nextRejet,
        updated_at: new Date().toISOString(),
      })
      .eq('id', row.id);
    if (error) {
      Swal.fire('Erreur', error.message || 'Rejet impossible.', 'error');
      return;
    }
    setPreviewHydratedRow((prev) => (prev ? { ...prev, statut: 'Rejetée', rejet: nextRejet } : prev));
    setRows((prev) => prev.map((item) => (String(item.id) === String(row.id) ? { ...item, statut: 'Rejetée', rejet: nextRejet } : item)));
    void sendCotationNotification({
      eventType: 'rejet',
      cotationId: row.id,
      cotationCode: String(row.code || ''),
      statut: 'Rejetée',
      rejectReason: nextReason,
      actorEmail: String(agent?.email || ''),
      actorName: String(agent?.Nom || agent?.email || ''),
      validatorName: String(agent?.Nom || agent?.email || ''),
      recipients: [String(row.gestionnaire_cotation || '')].filter(Boolean),
    }).catch((err) => console.warn('Notification rejet dashboard non envoyee:', err));
    Swal.fire('Succes', 'Cotation rejetee.', 'success');
  };

  const openPreviewRejectSidebar = async () => {
    const row = previewHydratedRow || previewRow;
    if (!row?.id || !canPreviewReject) return;
    const { value, isConfirmed } = await Swal.fire({
      title: 'Raison du rejet',
      input: 'textarea',
      inputLabel: 'Precisez le motif',
      inputPlaceholder: 'Ex: Informations manquantes...',
      showCancelButton: true,
      confirmButtonText: 'Rejeter',
      cancelButtonText: 'Annuler',
      inputValidator: (val) => (!String(val || '').trim() ? 'La raison est obligatoire.' : undefined),
    });
    if (!isConfirmed) return;
    await submitPreviewRejection(String(value || ''));
  };

  const openPreviewRejectHistory = async () => {
    const row = previewHydratedRow || previewRow;
    const history = parseRejectionHistory((row as any)?.rejet);
    if (history.length === 0) {
      Swal.fire('Info', 'Aucun historique de rejet.', 'info');
      return;
    }
    const html = history
      .map((entry, index) => {
        const when = entry.rejected_at ? new Date(entry.rejected_at).toLocaleString('fr-FR') : '-';
        return `<div style="text-align:left;margin-bottom:10px;"><b>#${index + 1}</b> - ${when}<br/><b>Validateur:</b> ${String(entry.validator_name || entry.validator_email || '-')}<br/><b>Motif:</b> ${String(entry.reason || '-')}</div>`;
      })
      .join('');
    await Swal.fire({ title: 'Historique des rejets', html, width: 700 });
  };

  const refreshDashboardRows = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('cotation')
        .select('*')
        .order('id', { ascending: false });
      if (error) throw error;
      const nextRows = ((data || []) as CotationRow[]).filter((row) => !isTemplateStatus(row.statut));
      setRows(nextRows);
      const { data: servicesData } = await supabase.from('services').select('name').order('name', { ascending: true });
      const serviceNames = Array.from(
        new Set(
          (servicesData || [])
            .map((item: any) => String(item?.name || '').trim())
            .filter(Boolean)
        )
      );
      setAllServices(serviceNames);

      const { data: agents } = await supabase.from('AGENTS').select('email, Nom').order('email', { ascending: true });
      const nameMap: Record<string, string> = {};
      (agents || []).forEach((agent: any) => {
        const email = String(agent?.email || '').trim().toLowerCase();
        const name = String(agent?.Nom || '').trim();
        if (email) nameMap[email] = name || email;
      });
      setAgentNameByEmail(nameMap);
    } catch (error) {
      console.error('Erreur chargement dashboard cotation:', error);
      setRows([]);
      setRegions(['Global']);
      setAgentNameByEmail({});
      setAllServices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshDashboardRows();
  }, []);

  const scopedRowsByPermission = useMemo(() => {
    const userEmail = String(agent?.email || '').trim().toLowerCase();
    const userRegion = String(agent?.REGION || '').trim().toLowerCase();
    const hasScopedVisibility = canViewOwnCotations || canViewRegionCotations || canViewAllCotations;
    return rows.filter((row) => {
      if (!hasScopedVisibility) return true;
      const managerEmail = String(row.gestionnaire_cotation || '').trim().toLowerCase();
      const rowRegion = String(row.Region || row.region || '').trim().toLowerCase();
      const ownMatch = canViewOwnCotations && Boolean(userEmail) && managerEmail === userEmail;
      const regionMatch = canViewRegionCotations && Boolean(userRegion) && rowRegion === userRegion;
      return canViewAllCotations || ownMatch || regionMatch;
    });
  }, [rows, agent?.email, agent?.REGION, canViewOwnCotations, canViewRegionCotations, canViewAllCotations]);

  useEffect(() => {
    const uniqueRegions = Array.from(
      new Set(
        scopedRowsByPermission
          .map((row) => String(row.Region || row.region || '').trim())
          .filter(Boolean),
      ),
    );
    setRegions(['Global', ...uniqueRegions]);
    if (activeRegion !== 'Global' && !uniqueRegions.includes(activeRegion)) {
      setActiveRegion('Global');
    }
  }, [scopedRowsByPermission, activeRegion]);

  const rowsWithFinancials = useMemo(
    () =>
      scopedRowsByPermission.map((row) => ({
        row,
        financial: getRowFinancials(row),
        date: parseDate(row),
      })),
    [scopedRowsByPermission],
  );

  const filteredRows = useMemo(() => {
    return rowsWithFinancials.filter((entry) => {
      const region = String(entry.row.Region || entry.row.region || '').trim();
      if (activeRegion !== 'Global' && region !== activeRegion) return false;
      if (entry.date) {
        if (entry.date.getFullYear() !== selectedYear) return false;
        if (selectedMonth !== 'all' && entry.date.getMonth() !== Number(selectedMonth)) return false;
      } else if (selectedMonth !== 'all') {
        // Sans date fiable, on garde la ligne uniquement sur vue "Tous les mois".
        return false;
      }
      return true;
    });
  }, [rowsWithFinancials, activeRegion, selectedYear, selectedMonth]);

  const monthlyData = useMemo(() => {
    const buckets = monthLabels.map((label) => ({
      month: label,
      total: 0,
      won: 0,
      validated: 0,
      todo: 0,
      vente: 0,
    }));
    filteredRows.forEach((entry) => {
      if (!entry.date) return;
      const month = entry.date.getMonth();
      const status = getStatusGroup(entry.row.statut);
      buckets[month].total += 1;
      buckets[month].vente += entry.financial.vente;
      if (status === 'gagnee') buckets[month].won += 1;
      if (status === 'validee' || status === 'gagnee') buckets[month].validated += 1;
      if (status === 'todo') buckets[month].todo += 1;
    });
    return selectedMonth === 'all' ? buckets : buckets.filter((_, idx) => idx === Number(selectedMonth));
  }, [filteredRows, selectedMonth]);

  const topClientsData = useMemo(() => {
    const map = new Map<string, { client: string; total: number; validated: number; pending: number; todo: number }>();
    filteredRows.forEach((entry) => {
      const client = parseClientName(entry.row.client);
      const status = getStatusGroup(entry.row.statut);
      if (!map.has(client)) {
        map.set(client, { client, total: 0, validated: 0, pending: 0, todo: 0 });
      }
      const current = map.get(client)!;
      current.total += 1;
      if (status === 'validee' || status === 'gagnee') current.validated += 1;
      if (status === 'pending') current.pending += 1;
      if (status === 'todo') current.todo += 1;
    });
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [filteredRows]);

  const transportModeData = useMemo(() => {
    const map = new Map<string, number>();
    filteredRows.forEach((entry) => {
      const mode = String(entry.row['mode de transport'] || 'Non renseigne').trim() || 'Non renseigne';
      map.set(mode, (map.get(mode) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, value], index) => ({
        name,
        value,
        color: ['#06b6d4', '#3b82f6', '#8b5cf6', '#14b8a6', '#f59e0b', '#ef4444'][index % 6],
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredRows]);

  const serviceData = useMemo(() => {
    const map = new Map<string, number>();
    filteredRows.forEach((entry) => {
      const service = String(entry.row.service_vendu || 'Non renseigne').trim() || 'Non renseigne';
      map.set(service, (map.get(service) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, value], index) => ({
        name,
        value,
        color: ['#a855f7', '#22c55e', '#f97316', '#2563eb', '#ec4899', '#64748b'][index % 6],
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredRows]);
  const transportModeTotal = useMemo(
    () => transportModeData.reduce((sum, item) => sum + item.value, 0),
    [transportModeData],
  );
  const serviceTotal = useMemo(
    () => serviceData.reduce((sum, item) => sum + item.value, 0),
    [serviceData],
  );

  const statusData = useMemo(() => {
    const map: Record<string, number> = {
      Rejetee: 0,
      EnAttente: 0,
      Todo: 0,
      Validee: 0,
      Gagnee: 0,
      Annulee: 0,
      Autre: 0,
    };
    filteredRows.forEach((entry) => {
      const status = getStatusGroup(entry.row.statut);
      if (status === 'rejetee') map.Rejetee += 1;
      else if (status === 'pending') map.EnAttente += 1;
      else if (status === 'todo') map.Todo += 1;
      else if (status === 'validee') map.Validee += 1;
      else if (status === 'gagnee') map.Gagnee += 1;
      else if (status === 'annulee') map.Annulee += 1;
      else map.Autre += 1;
    });
    return [
      { name: 'Rejetee', value: map.Rejetee, color: '#ef4444' },
      { name: 'En attente', value: map.EnAttente, color: '#f97316' },
      { name: 'Todo', value: map.Todo, color: '#22c55e' },
      { name: 'Validee', value: map.Validee, color: '#3b82f6' },
      { name: 'Gagnee', value: map.Gagnee, color: '#6366f1' },
      { name: 'Annulee', value: map.Annulee, color: '#94a3b8' },
      { name: 'Autre', value: map.Autre, color: '#64748b' },
    ].filter((item) => item.value > 0);
  }, [filteredRows]);

  const teamProductivityData = useMemo(() => {
    const map = new Map<string, { team: string; quote: number }>();
    filteredRows.forEach((entry) => {
      const manager = String(entry.row.gestionnaire_cotation || '').trim() || 'Non assigne';
      if (!map.has(manager)) map.set(manager, { team: manager, quote: 0 });
      map.get(manager)!.quote += 1;
    });
    return Array.from(map.values())
      .sort((a, b) => b.quote - a.quote)
      .slice(0, 6);
  }, [filteredRows]);

  const delaysData = useMemo(() => {
    const ranges = [
      { range: '< 24h', count: 0 },
      { range: '1-2 j', count: 0 },
      { range: '3-5 j', count: 0 },
      { range: '> 5 j', count: 0 },
    ];
    const now = Date.now();
    filteredRows.forEach((entry) => {
      if (!entry.date) return;
      const hours = Math.max((now - entry.date.getTime()) / (1000 * 60 * 60), 0);
      if (hours < 24) ranges[0].count += 1;
      else if (hours < 48) ranges[1].count += 1;
      else if (hours <= 120) ranges[2].count += 1;
      else ranges[3].count += 1;
    });
    return ranges;
  }, [filteredRows]);

  const quotationCards = useMemo(() => {
    const init = () => ({ count: 0, vente: 0, achat: 0, marge: 0 });
    const recu = init();
    const pendingValidation = init();
    const gagnee = init();
    const todo = init();
    const validated = init();
    const rejetee = init();

    filteredRows.forEach((entry) => {
      const status = getStatusGroup(entry.row.statut);
      const statusKey = normalize(String(entry.row.statut || ''));
      const isPendingLevelValidation =
        statusKey.includes(normalize('en attente validation niveau 1')) ||
        statusKey.includes(normalize('en attente validation niveau 2'));
      const isValidatedOnly =
        statusKey === normalize('validee') || statusKey === normalize('validée');
      const apply = (target: Financial & { count: number }) => {
        target.count += 1;
        target.vente += entry.financial.vente;
        target.achat += entry.financial.achat;
        target.marge += entry.financial.marge;
      };
      apply(recu);
      if (isPendingLevelValidation) apply(pendingValidation);
      if (status === 'gagnee') apply(gagnee);
      if (status === 'todo') apply(todo);
      else if (status === 'rejetee' || status === 'annulee') apply(rejetee);
      if (isValidatedOnly) apply(validated);
    });

    return [
      { id: 'total', title: 'Total cotation', ...recu, color: 'from-violet-600 via-fuchsia-500 to-purple-600' },
      { id: 'pendingValidation', title: 'Total cotation en attente de validation', ...pendingValidation, color: 'from-emerald-500 via-teal-500 to-cyan-500' },
      { id: 'won', title: 'Total cotation gagnee', ...gagnee, color: 'from-blue-600 via-indigo-500 to-violet-500' },
      { id: 'todo', title: 'Total cotation Todo', ...todo, color: 'from-slate-950 via-black to-slate-800' },
      { id: 'validated', title: 'Total cotation validee', ...validated, color: 'from-amber-500 via-yellow-500 to-orange-500' },
      { id: 'rejected', title: 'Total cotation rejetee', ...rejetee, color: 'from-rose-500 via-pink-500 to-red-500' },
    ];
  }, [filteredRows]);
  const serviceCards = useMemo(() => {
    const map = new Map<string, { service: string; count: number; vente: number; achat: number; marge: number }>();
    allServices.forEach((service) => {
      const key = String(service || '').trim();
      if (!key) return;
      map.set(key, { service: key, count: 0, vente: 0, achat: 0, marge: 0 });
    });
    filteredRows.forEach((entry) => {
      const service = String(entry.row.service_vendu || 'Non renseigne').trim() || 'Non renseigne';
      const current = map.get(service) || { service, count: 0, vente: 0, achat: 0, marge: 0 };
      current.count += 1;
      current.vente += entry.financial.vente;
      current.achat += entry.financial.achat;
      current.marge += entry.financial.marge;
      map.set(service, current);
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count || b.vente - a.vente);
  }, [filteredRows, allServices]);
  const serviceCardColors = [
    'from-sky-600 via-cyan-500 to-blue-600',
    'from-emerald-600 via-teal-500 to-cyan-500',
    'from-fuchsia-600 via-pink-500 to-rose-500',
    'from-indigo-600 via-violet-500 to-purple-500',
    'from-amber-600 via-orange-500 to-red-500',
    'from-slate-700 via-gray-600 to-zinc-600',
  ];
  const formatCurrency = (value: number) =>
    value.toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const formatDateTime = (value?: string | null) => {
    const raw = String(value || '').trim();
    if (!raw) return '-';
    const parsed = parseDate({ date_reception: raw });
    if (!parsed) return raw;
    return parsed.toLocaleString('fr-FR');
  };

  const activeRegionIndex = regions.indexOf(activeRegion);

  const handleMonthlyChartClick = (state: any) => {
    const monthLabel = state?.activeLabel;
    if (!monthLabel) return;
    const monthIndex = monthLabels.indexOf(String(monthLabel));
    if (monthIndex < 0) return;
    setMonthlyModalRegion('all');
    setMonthlyModal({ month: monthLabel, monthIndex });
  };

  const handleCardClick = (cardId: string, title: string) => {
    const rowsForCard = filteredRows.filter((entry) => {
      const status = getStatusGroup(entry.row.statut);
      const statusKey = normalize(String(entry.row.statut || ''));
      if (cardId === 'total') return true;
      if (cardId === 'pendingValidation') {
        return (
          statusKey.includes(normalize('en attente validation niveau 1')) ||
          statusKey.includes(normalize('en attente validation niveau 2'))
        );
      }
      if (cardId === 'won') return status === 'gagnee';
      if (cardId === 'todo') return status === 'todo';
      if (cardId === 'validated') {
        return statusKey === normalize('validee') || statusKey === normalize('validée');
      }
      if (cardId === 'rejected') return status === 'rejetee' || status === 'annulee';
      return true;
    });
    setCardModalRegion('all');
    setCardModal({ title, rows: rowsForCard });
  };
  const handleServiceCardClick = (service: string) => {
    const targetService = String(service || '').trim();
    const rowsForCard = filteredRows.filter(
      (entry) => (String(entry.row.service_vendu || 'Non renseigne').trim() || 'Non renseigne') === targetService
    );
    setCardModalRegion('all');
    setCardModal({ title: `Service: ${targetService}`, rows: rowsForCard });
  };

  const getPreparedByLabel = (value?: string) => {
    const raw = String(value || '').trim();
    if (!raw) return '-';
    return agentNameByEmail[raw.toLowerCase()] || raw;
  };

  const computeSummary = (entries: Array<{ financial: Financial }>) => {
    return entries.reduce(
      (acc, current) => {
        acc.vente += current.financial.vente;
        acc.achat += current.financial.achat;
        acc.marge += current.financial.marge;
        return acc;
      },
      { vente: 0, achat: 0, marge: 0 },
    );
  };

  const exportRowsToExcel = (title: string, entries: Array<{ row: CotationRow; financial: Financial; date: Date | null }>) => {
    const excelRows = entries.map((item, index) => ({
      N: index + 1,
      DateReception: formatDateTime(item.row.date_reception || item.row.created_at),
      Code: String(item.row.code || '-'),
      PreparePar: getPreparedByLabel(item.row.gestionnaire_cotation),
      Client: parseClientName(item.row.client),
      Region: String(item.row.Region || item.row.region || '-'),
      Vente: Number(formatCurrency(item.financial.vente).replace(/\s/g, '').replace(',', '.')),
      Achat: Number(formatCurrency(item.financial.achat).replace(/\s/g, '').replace(',', '.')),
      Marge: Number(formatCurrency(item.financial.marge).replace(/\s/g, '').replace(',', '.')),
      Statut: String(item.row.statut || 'Draft'),
    }));
    const worksheet = XLSX.utils.json_to_sheet(excelRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Cotations');
    XLSX.writeFile(workbook, `${title.replace(/\s+/g, '_')}.xlsx`);
  };

  const printRows = (title: string, entries: Array<{ row: CotationRow; financial: Financial; date: Date | null }>) => {
    const rowsHtml = entries
      .map(
        (item, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${formatDateTime(item.row.date_reception || item.row.created_at)}</td>
            <td>${String(item.row.code || '-')}</td>
            <td>${getPreparedByLabel(item.row.gestionnaire_cotation)}</td>
            <td>${parseClientName(item.row.client)}</td>
            <td>${String(item.row.Region || item.row.region || '-')}</td>
            <td style="text-align:right">${formatCurrency(item.financial.vente)}</td>
            <td style="text-align:right">${formatCurrency(item.financial.achat)}</td>
            <td style="text-align:right">${formatCurrency(item.financial.marge)}</td>
            <td>${String(item.row.statut || 'Draft')}</td>
          </tr>`,
      )
      .join('');
    const popup = window.open('', '_blank', 'width=1200,height=800');
    if (!popup) return;
    popup.document.write(`
      <html><head><title>${title}</title>
      <style>body{font-family:Arial,sans-serif;padding:16px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:8px;font-size:12px}th{background:#f5f5f5;text-align:left}</style>
      </head><body>
      <h2>${title}</h2>
      <table>
        <thead><tr><th>N°</th><th>Date reception</th><th>Code</th><th>Prepare par</th><th>Client</th><th>Region</th><th>Vente</th><th>Achat</th><th>Marge</th><th>Statut</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      </body></html>
    `);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const modalRows = useMemo(() => {
    if (!monthlyModal) return [];
    const monthRows = filteredRows.filter((entry) => entry.date && entry.date.getMonth() === monthlyModal.monthIndex);
    const regionFiltered =
      monthlyModalRegion === 'all'
        ? monthRows
        : monthRows.filter((entry) => String(entry.row.Region || entry.row.region || '') === monthlyModalRegion);
    return [...regionFiltered].sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  }, [filteredRows, monthlyModal, monthlyModalRegion]);

  const cardModalRows = useMemo(() => {
    if (!cardModal) return [];
    const regionFiltered =
      cardModalRegion === 'all'
        ? cardModal.rows
        : cardModal.rows.filter((entry) => String(entry.row.Region || entry.row.region || '') === cardModalRegion);
    return [...regionFiltered].sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  }, [cardModal, cardModalRegion]);

  const monthlyModalRegions = useMemo(
    () => ['all', ...Array.from(new Set((monthlyModal ? filteredRows : []).map((entry) => String(entry.row.Region || entry.row.region || '').trim()).filter(Boolean)))],
    [monthlyModal, filteredRows],
  );

  const cardModalRegions = useMemo(
    () => ['all', ...Array.from(new Set((cardModal?.rows || []).map((entry) => String(entry.row.Region || entry.row.region || '').trim()).filter(Boolean)))],
    [cardModal],
  );
  const getStatusBadgeClass = (status?: string) => {
    const key = normalize(String(status || ''));
    if (key.includes('niveau1') && key.includes('validation')) return 'bg-amber-100 text-amber-800';
    if (key.includes('niveau2') && key.includes('validation')) return 'bg-orange-100 text-orange-800';
    if (key.includes('valid')) return 'bg-blue-100 text-blue-700';
    if (key.includes('gagn') || key.includes('won')) return 'bg-emerald-100 text-emerald-700';
    if (key.includes('rej') || key.includes('annul')) return 'bg-rose-100 text-rose-700';
    if (key.includes('draft')) return 'bg-slate-100 text-slate-700';
    if (key.includes('todo') || key.includes('to do')) return 'bg-indigo-100 text-indigo-700';
    return 'bg-gray-100 text-gray-700';
  };

  const topClientsModalRegions = useMemo(
    () => ['all', ...Array.from(new Set(rowsWithFinancials.map((entry) => String(entry.row.Region || entry.row.region || '').trim()).filter(Boolean)))],
    [rowsWithFinancials],
  );

  const topClientsModalData = useMemo(() => {
    const map = new Map<string, { client: string; montant: number; count: number }>();
    rowsWithFinancials.forEach((entry) => {
      const rowDate = entry.date;
      if (!rowDate) return;
      if (rowDate.getFullYear() !== topClientsModalYear) return;
      if (topClientsModalMonth !== 'all' && rowDate.getMonth() !== Number(topClientsModalMonth)) return;
      const rowRegion = String(entry.row.Region || entry.row.region || '').trim();
      if (topClientsModalRegion !== 'all' && rowRegion !== topClientsModalRegion) return;
      const client = parseClientName(entry.row.client);
      if (!map.has(client)) {
        map.set(client, { client, montant: 0, count: 0 });
      }
      const current = map.get(client)!;
      current.montant += entry.financial.vente;
      current.count += 1;
    });
    return Array.from(map.values())
      .sort((a, b) => b.montant - a.montant)
      .slice(0, 10);
  }, [rowsWithFinancials, topClientsModalYear, topClientsModalMonth, topClientsModalRegion]);

  const topClientQuotationRows = useMemo(() => {
    if (!selectedTopClient) return [];
    return rowsWithFinancials
      .filter((entry) => {
        const rowDate = entry.date;
        if (!rowDate) return false;
        if (rowDate.getFullYear() !== topClientsModalYear) return false;
        if (topClientsModalMonth !== 'all' && rowDate.getMonth() !== Number(topClientsModalMonth)) return false;
        const rowRegion = String(entry.row.Region || entry.row.region || '').trim();
        if (topClientsModalRegion !== 'all' && rowRegion !== topClientsModalRegion) return false;
        return parseClientName(entry.row.client) === selectedTopClient;
      })
      .sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  }, [rowsWithFinancials, selectedTopClient, topClientsModalYear, topClientsModalMonth, topClientsModalRegion]);

  const topClientsChartData = useMemo(() => {
    if (!selectedTopClient) return topClientsModalData;
    if (!topClientQuotationRows.length) return [];
    return topClientQuotationRows.map((entry, index) => ({
      client: String(entry.row.code || `Cotation ${index + 1}`),
      montant: entry.financial.vente,
      count: 1,
    }));
  }, [selectedTopClient, topClientQuotationRows, topClientsModalData]);

  useEffect(() => {
    if (!topClientsModalOpen) return;
    if (!topClientsModalData.length) {
      setSelectedTopClient('');
      return;
    }
    if (!selectedTopClient || !topClientsModalData.some((item) => item.client === selectedTopClient)) {
      setSelectedTopClient(topClientsModalData[0].client);
    }
  }, [topClientsModalOpen, topClientsModalData, selectedTopClient]);

  const printTopClientsModal = () => {
    if (!topClientsModalRef.current) return;
    const popup = window.open('', '_blank', 'width=1280,height=900');
    if (!popup) return;
    popup.document.write(`
      <html>
      <head>
        <title>Top 10 Clients</title>
        <style>body{font-family:Arial,sans-serif;margin:16px} .no-print{display:none !important;}</style>
      </head>
      <body>${topClientsModalRef.current.innerHTML}</body>
      </html>
    `);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const toggleTopClientsFullscreen = async () => {
    const element = topClientsModalRef.current;
    if (!element) return;
    if (!document.fullscreenElement) {
      await element.requestFullscreen();
    } else if (document.fullscreenElement === element) {
      await document.exitFullscreen();
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="sticky top-0 z-40 border-b bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{menuTitle} Cotation</h1>
            <p className="text-sm text-gray-500">Vue analytique des cotations par region et performance</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex w-auto rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
              {regions.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => setActiveRegion(region)}
                  className={`relative z-10 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    activeRegion === region
                      ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  {region}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 outline-none transition focus:border-gray-500"
              >
                {monthOptions.map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(event) => setSelectedYear(Number(event.target.value))}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 outline-none transition focus:border-gray-500"
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onMenuChange?.('dashboard-2')}
                className="inline-flex items-center justify-center p-1 text-slate-700 transition hover:text-slate-900"
                title="Basculer vers Dashboard 2 (mode dark)"
              >
                <SunMoon size={14} />
              </button>
              <button
                type="button"
                onClick={() => void refreshDashboardRows()}
                className="inline-flex items-center justify-center rounded-md border border-gray-300 p-1 text-slate-700 transition hover:bg-gray-100 hover:text-slate-900"
                title="Actualiser les donnees"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6 p-5">
        <div className="mb-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCardsViewMode('global')}
            className={`rounded-[1px] border px-3 py-1 text-xs font-semibold transition ${
              cardsViewMode === 'global'
                ? 'border-red-600 bg-red-600 text-white'
                : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            Vue globale
          </button>
          <button
            type="button"
            onClick={() => setCardsViewMode('services')}
            className={`rounded-[1px] border px-3 py-1 text-xs font-semibold transition ${
              cardsViewMode === 'services'
                ? 'border-red-600 bg-red-600 text-white'
                : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            Par services
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(cardsViewMode === 'global' ? quotationCards : serviceCards).map((card, index) => {
            return (
              <div
                key={cardsViewMode === 'global' ? card.title : (card as { service: string }).service}
                role="button"
                tabIndex={0}
                onClick={() =>
                  cardsViewMode === 'global'
                    ? handleCardClick((card as { id: string }).id, (card as { title: string }).title)
                    : handleServiceCardClick((card as { service: string }).service)
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    if (cardsViewMode === 'global') {
                      handleCardClick((card as { id: string }).id, (card as { title: string }).title);
                    } else {
                      handleServiceCardClick((card as { service: string }).service);
                    }
                  }
                }}
                className={`rounded-xl bg-gradient-to-r p-[1px] shadow-sm transition-transform duration-300 hover:scale-[1.03] ${
                  cardsViewMode === 'global'
                    ? (card as { color: string }).color
                    : serviceCardColors[index % serviceCardColors.length]
                }`}
              >
                <div className="rounded-[11px] bg-white/10 p-4 text-white backdrop-blur-sm">
                  <div>
                    <p className="text-sm font-semibold text-white/90">
                      {cardsViewMode === 'global'
                        ? (card as { title: string }).title
                        : `Service ${String((card as { service: string }).service || '').trim()}`}
                    </p>
                    <div className="mt-2 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-3xl font-bold">{formatCurrency((card as { vente: number }).vente)}</p>
                        <p className="text-xs uppercase tracking-wide text-white/80">USD</p>
                      </div>
                      <div className="text-right leading-tight">
                        <p className="text-2xl font-bold text-white/95">{(card as { count: number }).count}</p>
                        <p className="text-[10px] uppercase tracking-wide text-white/80">cotation</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-md bg-white/15 px-2 py-1">
                      <p className="text-white/80">Vente</p>
                      <p className="font-semibold">{formatCurrency((card as { vente: number }).vente)}</p>
                    </div>
                    <div className="rounded-md bg-white/15 px-2 py-1">
                      <p className="text-white/80">Achat</p>
                      <p className="font-semibold">{formatCurrency((card as { achat: number }).achat)}</p>
                    </div>
                    <div className="rounded-md bg-white/15 px-2 py-1">
                      <p className="text-white/80">Marge</p>
                      <p className="font-semibold">{formatCurrency((card as { marge: number }).marge)}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {cardsViewMode === 'global' && (
          <>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">Stats des Cotations recu par mois</h2>
            <span className="text-xs font-medium text-gray-500">
              Region: {activeRegion} - {selectedMonth === 'all' ? 'Tous' : monthLabels[Number(selectedMonth)]} {selectedYear}
            </span>
          </div>
          <div className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData} onClick={handleMonthlyChartClick}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="total" name="Total" stroke="#ef4444" strokeWidth={2} />
                <Line type="monotone" dataKey="validated" name="Validee" stroke="#3b82f6" strokeWidth={2} />
                <Line type="monotone" dataKey="won" name="Gagne" stroke="#22c55e" strokeWidth={2} />
                <Line type="monotone" dataKey="todo" name="Todo" stroke="#111827" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-10">
          <div
            className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition-transform duration-300 hover:scale-[1.01] xl:col-span-4"
            role="button"
            tabIndex={0}
            onClick={() => setTopClientsModalOpen(true)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') setTopClientsModalOpen(true);
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">Top 10 des Clients par Demande</h2>
              <span className="rounded-md bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-600">Cliquer pour detail</span>
            </div>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={topClientsData} margin={{ top: 8, right: 10, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="client" tick={{ fontSize: 10 }} interval={0} angle={-12} textAnchor="end" height={45} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="total" fill="#a3a3a3" name="Total cotations" radius={[8, 8, 0, 0]} />
                  <Line type="monotone" dataKey="total" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3, strokeWidth: 2, fill: '#fff' }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm xl:col-span-3">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900">Repartition par mode de transport</h2>
              <FileBarChart2 size={18} className="text-gray-500" />
            </div>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={transportModeData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={42} outerRadius={82} paddingAngle={3}>
                    {transportModeData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <text x="50%" y="48%" textAnchor="middle" className="fill-slate-700 text-[11px] font-semibold">
                    Modes
                  </text>
                  <text x="50%" y="56%" textAnchor="middle" className="fill-slate-900 text-[14px] font-bold">
                    {transportModeTotal}
                  </text>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm xl:col-span-3">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900">Repartition par service</h2>
              <Globe2 size={16} className="text-gray-500" />
            </div>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={serviceData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={42} outerRadius={82} paddingAngle={3}>
                    {serviceData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <text x="50%" y="48%" textAnchor="middle" className="fill-slate-700 text-[11px] font-semibold">
                    Services
                  </text>
                  <text x="50%" y="56%" textAnchor="middle" className="fill-slate-900 text-[14px] font-bold">
                    {serviceTotal}
                  </text>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
          </>
        )}
      </div>

      {monthlyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="h-[88vh] w-full max-w-7xl overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="px-5 pt-5 text-lg font-bold text-gray-900">
                Visualisation cotations - {monthlyModal.month} {selectedYear}
              </h3>
              <div className="mr-4 mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => printRows(`Cotations_${monthlyModal.month}_${selectedYear}`, modalRows)}
                  className="rounded-md border border-slate-500 bg-gradient-to-r from-slate-700 to-slate-900 px-3 py-1 text-xs font-semibold text-white hover:from-slate-600 hover:to-slate-800"
                >
                  <span className="inline-flex items-center gap-1"><Printer size={13} /> Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportRowsToExcel(`Cotations_${monthlyModal.month}_${selectedYear}`, modalRows)}
                  className="rounded-md border border-emerald-400 bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1 text-xs font-semibold text-white hover:from-emerald-500 hover:to-teal-500"
                >
                  <span className="inline-flex items-center gap-1"><FileSpreadsheet size={13} /> Export Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMonthlyModal(null)}
                  className="rounded-md p-1 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="grid h-[calc(88vh-72px)] grid-cols-1 gap-4 overflow-hidden px-5 pb-5 lg:grid-cols-2">
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="font-semibold text-gray-900">Stats des Cotations recu par mois (vue complete)</h4>
                  <span className="text-xs text-gray-500">Region: {activeRegion}</span>
                </div>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="total" name="Total" stroke="#ef4444" strokeWidth={2} />
                      <Line type="monotone" dataKey="validated" name="Validee" stroke="#3b82f6" strokeWidth={2} />
                      <Line type="monotone" dataKey="won" name="Gagne" stroke="#22c55e" strokeWidth={2} />
                      <Line type="monotone" dataKey="todo" name="Todo" stroke="#111827" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                    <div className="flex items-center gap-3">
                      <span className="h-10 w-1.5 rounded-full bg-cyan-500" />
                      <div>
                        <p className="text-xs text-gray-500">Nombre de cotations (mois)</p>
                        <p className="text-2xl font-bold text-gray-900">{modalRows.length}</p>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                    <div className="flex items-center gap-3">
                      <span className="h-10 w-1.5 rounded-full bg-fuchsia-500" />
                      <div>
                        <p className="text-xs text-gray-500">Montant vente (mois)</p>
                        <p className="text-2xl font-bold text-gray-900">
                          {formatCurrency(modalRows.reduce((sum, item) => sum + item.financial.vente, 0))}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white transition-transform duration-300 hover:scale-[1.01]">
                <div className="border-b border-gray-200 px-4 py-3">
                  <h4 className="font-semibold text-gray-900">Liste des cotations ({modalRows.length})</h4>
                  <div className="mt-2 inline-flex flex-wrap rounded-lg border border-gray-200 bg-gray-50 p-1">
                    {monthlyModalRegions.map((region) => (
                      <button
                        key={region}
                        type="button"
                        onClick={() => setMonthlyModalRegion(region)}
                        className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                          monthlyModalRegion === region ? 'bg-red-600 text-white' : 'text-gray-600 hover:bg-white'
                        }`}
                      >
                        {region === 'all' ? 'Global' : region}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="h-[calc(88vh-180px)] overflow-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead className="sticky top-0 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="border-b border-gray-200 px-3 py-2 text-left">N°</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-left">Date reception</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-left">Code</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-left">Client</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-left">Region</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-left">Mode transport</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-right">Vente</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-right">Achat</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-right">Marge</th>
                        <th className="border-b border-gray-200 px-3 py-2 text-left">Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalRows.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="px-3 py-8 text-center text-gray-500">
                            Aucune cotation trouvee pour ce mois.
                          </td>
                        </tr>
                      ) : (
                        modalRows.map((item, index) => (
                          <tr key={`${item.row.id || index}`} className="border-b border-gray-100 transition-transform duration-200 hover:scale-[1.005] hover:bg-gray-50">
                            <td className="px-3 py-2">{index + 1}</td>
                            <td className="px-3 py-2">{formatDateTime(item.row.date_reception || item.row.created_at)}</td>
                            <td className="px-3 py-2">
                              <button
                                type="button"
                                onClick={() => setPreviewRow(item.row)}
                                className="font-semibold text-blue-700 hover:underline"
                              >
                                {String((item.row as any).code || '-')}
                              </button>
                            </td>
                            <td className="px-3 py-2">{parseClientName(item.row.client)}</td>
                            <td className="px-3 py-2">{String(item.row.Region || item.row.region || '-')}</td>
                            <td className="px-3 py-2">
                              <span className="inline-flex rounded-full bg-cyan-100 px-2 py-0.5 font-semibold text-cyan-700">
                                {String(item.row['mode de transport'] || '-')}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right">{formatCurrency(item.financial.vente)}</td>
                            <td className="px-3 py-2 text-right">{formatCurrency(item.financial.achat)}</td>
                            <td className="px-3 py-2 text-right">{formatCurrency(item.financial.marge)}</td>
                            <td className="px-3 py-2">
                              <span className="inline-flex rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                                {getDisplayStatusLabel(item.row.statut)}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {cardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="h-[86vh] w-full max-w-7xl overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <h3 className="text-lg font-bold text-gray-900">{cardModal.title}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => printRows(cardModal.title, cardModalRows)}
                  className="rounded-md border border-slate-500 bg-gradient-to-r from-slate-700 to-slate-900 px-3 py-1 text-xs font-semibold text-white hover:from-slate-600 hover:to-slate-800"
                >
                  <span className="inline-flex items-center gap-1"><Printer size={13} /> Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportRowsToExcel(cardModal.title, cardModalRows)}
                  className="rounded-md border border-emerald-400 bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1 text-xs font-semibold text-white hover:from-emerald-500 hover:to-teal-500"
                >
                  <span className="inline-flex items-center gap-1"><FileSpreadsheet size={13} /> Export Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => void refreshDashboardRows()}
                  className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-gray-50"
                  title="Actualiser les donnees"
                >
                  <span className="inline-flex items-center gap-1"><RefreshCw size={13} /> Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardModal(null)}
                  className="rounded-md p-1 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-b border-gray-200 bg-gray-50 px-5 py-3 md:grid-cols-4">
              <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-cyan-500" />
                  <div>
                    <p className="text-xs text-gray-500">Nombre cotations</p>
                    <p className="font-bold text-gray-900">{cardModalRows.length}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-violet-500" />
                  <div>
                    <p className="text-xs text-gray-500">Vente</p>
                    <p className="font-bold text-gray-900">{formatCurrency(computeSummary(cardModalRows).vente)}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-emerald-500" />
                  <div>
                    <p className="text-xs text-gray-500">Achat</p>
                    <p className="font-bold text-gray-900">{formatCurrency(computeSummary(cardModalRows).achat)}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-fuchsia-500" />
                  <div>
                    <p className="text-xs text-gray-500">Marge</p>
                    <p className="font-bold text-gray-900">{formatCurrency(computeSummary(cardModalRows).marge)}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="h-[calc(86vh-72px)] overflow-auto transition-transform duration-300 hover:scale-[1.01]">
              <div className="border-b border-gray-200 px-5 py-2">
                <div className="inline-flex flex-wrap rounded-lg border border-gray-200 bg-gray-50 p-1">
                  {cardModalRegions.map((region) => (
                    <button
                      key={region}
                      type="button"
                      onClick={() => setCardModalRegion(region)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                        cardModalRegion === region ? 'bg-red-600 text-white' : 'text-gray-600 hover:bg-white'
                      }`}
                    >
                      {region === 'all' ? 'Global' : region}
                    </button>
                  ))}
                </div>
              </div>
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="border-b border-gray-200 px-3 py-2 text-left">N°</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-left">Date reception</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-left">Code</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-left">Gestionnaire</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-left">Client</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-left">Region</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-left">Mode transport</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-right">Vente</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-right">Achat</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-right">Marge</th>
                    <th className="border-b border-gray-200 px-3 py-2 text-left">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {cardModalRows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-3 py-8 text-center text-gray-500">
                        Aucune cotation trouvee pour ce filtre.
                      </td>
                    </tr>
                  ) : (
                    cardModalRows.map((item, index) => (
                      <tr key={`${item.row.id || index}`} className="border-b border-gray-100 transition-transform duration-200 hover:scale-[1.005] hover:bg-gray-50">
                        <td className="px-3 py-2">{index + 1}</td>
                        <td className="px-3 py-2">{formatDateTime(item.row.date_reception || item.row.created_at)}</td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => setPreviewRow(item.row)}
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            {String((item.row as any).code || '-')}
                          </button>
                        </td>
                        <td className="px-3 py-2">{getPreparedByLabel(item.row.gestionnaire_cotation)}</td>
                        <td className="px-3 py-2">{parseClientName(item.row.client)}</td>
                        <td className="px-3 py-2">{String(item.row.Region || item.row.region || '-')}</td>
                        <td className="px-3 py-2">
                          <span className="inline-flex rounded-full bg-cyan-100 px-2 py-0.5 font-semibold text-cyan-700">
                            {String(item.row['mode de transport'] || '-')}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">{formatCurrency(item.financial.vente)}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(item.financial.achat)}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(item.financial.marge)}</td>
                        <td className="px-3 py-2">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusBadgeClass(item.row.statut)}`}>
                            {getDisplayStatusLabel(item.row.statut)}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="fixed bottom-4 right-4 rounded-lg bg-gray-900 px-3 py-2 text-xs text-white shadow-lg">
          Chargement des donnees cotation...
        </div>
      )}

      {topClientsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div ref={topClientsModalRef} className="h-[80vh] w-full max-w-6xl overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
              <h3 className="text-xl font-bold text-gray-900">Top 10 Clients</h3>
              <div className="flex items-center gap-3 text-gray-500">
                <button type="button" onClick={printTopClientsModal} className="rounded-md p-1 hover:bg-gray-100"><Printer size={14} /></button>
                <button type="button" onClick={() => void toggleTopClientsFullscreen()} className="rounded-md p-1 hover:bg-gray-100"><Expand size={14} /></button>
                <button type="button" onClick={() => setTopClientsModalOpen(false)} className="rounded-md p-1 hover:bg-gray-100"><X size={14} /></button>
              </div>
            </div>

            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2">
              <div className="inline-flex flex-wrap rounded-lg border border-gray-200 bg-gray-50 p-1">
                {topClientsModalRegions.map((region) => (
                  <button
                    key={region}
                    type="button"
                    onClick={() => setTopClientsModalRegion(region)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                      topClientsModalRegion === region ? 'bg-red-600 text-white' : 'text-gray-600 hover:bg-white'
                    }`}
                  >
                    {region === 'all' ? 'Toutes' : region}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-600">Annee:</label>
                <select
                  value={topClientsModalYear}
                  onChange={(event) => setTopClientsModalYear(Number(event.target.value))}
                  className="rounded-md border border-gray-300 px-2 py-1 text-xs"
                >
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
                <label className="text-xs text-gray-600">Mois:</label>
                <select
                  value={topClientsModalMonth}
                  onChange={(event) => setTopClientsModalMonth(event.target.value)}
                  className="rounded-md border border-gray-300 px-2 py-1 text-xs"
                >
                  {monthOptions.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.value === 'all' ? 'Tous les mois' : month.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid h-[calc(80vh-108px)] grid-cols-1 gap-3 p-4 lg:grid-cols-[280px_1fr]">
              <div className="overflow-auto rounded-lg border border-gray-200 p-2.5">
                <h4 className="mb-2 text-lg font-bold text-gray-900">Liste des Clients</h4>
                <div className="space-y-1.5">
                  {topClientsModalData.map((item, index) => (
                    <button
                      key={item.client}
                      type="button"
                      onClick={() => setSelectedTopClient(item.client)}
                      className={`block w-full rounded-lg border p-2 text-left transition ${
                        selectedTopClient === item.client ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-gray-50 hover:bg-gray-100'
                      }`}
                    >
                      <p className="text-xs font-semibold text-gray-900">{index + 1}. {item.client}</p>
                      <p className="text-xs text-gray-500">{item.count} cotations</p>
                      <p className="text-xs font-bold text-red-600">USD {formatCurrency(item.montant)}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border border-gray-200 p-2.5">
                <h4 className="mb-2 text-lg font-bold text-gray-900">
                  {selectedTopClient ? `Graphique cotations - ${selectedTopClient}` : 'Graphique'}
                </h4>
                <div className="h-[52vh]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={topClientsChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="client" interval={0} angle={-10} textAnchor="end" height={70} />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="montant" fill="#a3a3a3" name="Montant USD" radius={[8, 8, 0, 0]} />
                      <Line type="monotone" dataKey="montant" stroke="#ef4444" strokeWidth={3} dot={{ r: 4 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                {selectedTopClient && (
                  <div className="mt-2 max-h-24 overflow-auto">
                    <div className="flex flex-wrap gap-1">
                      {topClientQuotationRows.map((entry, idx) => (
                        <button
                          key={`${entry.row.id || idx}`}
                          type="button"
                          onClick={() => setPreviewRow(entry.row)}
                          className="rounded border border-gray-200 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-gray-100"
                        >
                          {String(entry.row.code || `Cotation ${idx + 1}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <CotationPreviewModal
        isOpen={Boolean(previewRow)}
        mode="view"
        isEditMode={previewEditMode}
        row={previewHydratedRow || previewRow}
        documents={parseStoredFiles((previewHydratedRow || previewRow)?.hasfile)}
        clientAddress="-"
        pocOptions={[]}
        selectedPocId={null}
        fallbackPocEmail={parsePocFromClient((previewHydratedRow || previewRow)?.client).poc_email}
        noteSections={parseCotationNoteSections((previewHydratedRow || previewRow)?.note)}
        getPreparedByLabel={getPreparedByLabel}
        onClose={() => setPreviewRow(null)}
        onSelectPoc={() => {}}
        onActivateEdit={() => setPreviewEditMode(true)}
        onSaveCotation={() => void handleSavePreview()}
        onSubmitCotation={() => void openSubmitValidationPanel()}
        onValidateCotation={() => void validatePreviewRow()}
        onOpenRejectSidebar={() => void openPreviewRejectSidebar()}
        onOpenRejectHistory={() => void openPreviewRejectHistory()}
        onDuplicateCotation={() => void handleDuplicatePreview()}
        onOpenCbmCalculator={() => setShowCbmModal(true)}
        canUpdateCotation={canPreviewUpdate}
        canSubmitCotation={canPreviewSubmit}
        canDuplicateCotation={canPreviewDuplicate}
        canValidateCotation={canPreviewValidate}
        showPrimaryCotationActions={showPreviewFooter}
        showWonAction={canPreviewShowWon}
        showRejectAction={canPreviewReject}
        canShowRejectHistory={canPreviewRejectHistory}
        savingCotation={savingPreviewCotation}
        duplicatingCotation={duplicatingPreviewCotation}
        cargoHeaders={previewCargoHeaders}
        quotationDetails={previewQuotationDetails}
        loadingQuotationDetails={loadingPreviewDetails}
        onChangeCargoHeaderValue={(index, value) =>
          setPreviewCargoHeaders((prev) => prev.map((item, i) => (i === index ? { ...item, value } : item)))
        }
        onChangeQuotationDetailValue={(index, field, value) =>
          setPreviewQuotationDetails((prev) =>
            prev.map((item, i) => {
              if (i !== index) return item;
              const parsed = Number(String(value).replace(',', '.').trim());
              if (field === 'unit') return { ...item, unit: value };
              return { ...item, [field]: Number.isFinite(parsed) ? parsed : 0 };
            })
          )
        }
        onToggleQuotationDetailVat={(index) =>
          setPreviewQuotationDetails((prev) => prev.map((item, i) => (i === index ? { ...item, hasVat: !item.hasVat } : item)))
        }
        onRemoveQuotationDetailLine={(index) =>
          setPreviewQuotationDetails((prev) => prev.filter((_, i) => i !== index))
        }
        terminalValues={[]}
        terminalOptions={[]}
        headerLinkOptions={[]}
        uomOptions={[]}
        uomSymbolByUom={{}}
      />
      <CbmCalculationModal
        isOpen={showCbmModal}
        rows={cbmRows}
        onClose={() => setShowCbmModal(false)}
        onApply={applySimpleCbmToHeaders}
        setRows={setCbmRows}
      />
      {showSubmitValidationPanel && (
        <div className="fixed inset-0 z-[82]">
          <div className="absolute inset-0 bg-black/55" onClick={() => setShowSubmitValidationPanel(false)} />
          <aside className="absolute right-0 top-0 h-full w-full max-w-md border-l border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
                <h3 className="text-sm font-semibold">Sélection des validateurs</h3>
                <button
                  type="button"
                  onClick={() => void openSubmitValidationPanel()}
                  disabled={loadingValidationAgents || submittingWithValidation}
                  className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw size={15} className={loadingValidationAgents ? 'animate-spin' : ''} />
                </button>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {loadingValidationAgents ? (
                  <div className="flex items-center gap-2 text-xs text-slate-300">Chargement des validateurs...</div>
                ) : (
                  <>
                    <div className="rounded border border-slate-700 bg-slate-800 p-2">
                      <div className="mb-2 text-xs font-semibold">Niveau 1</div>
                      {commercialValidators.map((option) => (
                        <label key={`d1-${option.id}`} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-slate-700/70">
                          <input
                            type="radio"
                            name="dash-validation-lvl1"
                            checked={selectedCommercialValidatorId === option.id}
                            onChange={() => setSelectedCommercialValidatorId(option.id)}
                          />
                          <span className="font-medium">{option.name}</span>
                          <span className="text-slate-400">({option.email})</span>
                        </label>
                      ))}
                    </div>
                    <div className="rounded border border-slate-700 bg-slate-800 p-2">
                      <div className="mb-2 text-xs font-semibold">Niveau 2</div>
                      {dgValidators.map((option) => (
                        <label key={`d2-${option.id}`} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-slate-700/70">
                          <input
                            type="radio"
                            name="dash-validation-lvl2"
                            checked={selectedDgValidatorId === option.id}
                            onChange={() => setSelectedDgValidatorId(option.id)}
                          />
                          <span className="font-medium">{option.name}</span>
                          <span className="text-slate-400">({option.email})</span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-700 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setShowSubmitValidationPanel(false)}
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
    </div>
  );
}

export default Dashboard;
