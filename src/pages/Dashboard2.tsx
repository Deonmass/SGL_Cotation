import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Printer, RefreshCw, SunMoon, X } from 'lucide-react';
import Swal from 'sweetalert2';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { supabase } from '../services/supabase';
import * as XLSX from 'xlsx';
import CotationPreviewModal from '../components/CotationPreviewModal';
import CbmCalculationModal from '../components/CbmCalculationModal';
import { sendCotationNotification } from '../services/cotationNotificationService';
import { usePermission } from '../hooks/usePermission';
import { useAuth } from '../contexts/AuthContext';

interface Dashboard2Props {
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
  service_vendu?: string;
  'mode de transport'?: string;
  date_reception?: string;
  created_at?: string;
  hasfile?: string;
  headers?: string | null;
  note?: string | null;
  rejet?: string | null;
  gestionnaire_cotation?: string;
  debours?: string | null;
  prestations?: string | null;
  validation_commercial?: string | null;
  validation_dg?: string | null;
  [key: string]: any;
};

type ScopedEntry = {
  row: CotationRow;
  date: Date | null;
  financial: { vente: number; achat: number; marge: number };
};

type ValidationAgentOption = {
  id: number;
  name: string;
  email: string;
};

const monthLabels = ['Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aout', 'Sep', 'Oct', 'Nov', 'Dec'];
const DUPLICATE_PREFILL_STORAGE_KEY = 'sgl_cotation_duplicate_prefill_v1';
const monthOptions = [{ value: 'all', label: 'Tous' }, ...monthLabels.map((label, idx) => ({ value: String(idx), label }))];
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const isTemplateStatus = (status?: string) => normalize(String(status || '')) === 'template';

const getDisplayStatusLabel = (status?: string) => {
  const raw = String(status || 'Draft');
  const key = normalize(raw);
  if (key.includes('en attente validation niveau 1')) return '1er validation';
  if (key.includes('en attente validation niveau 2')) return '2eme validation';
  return raw;
};

const parseDate = (raw?: string) => {
  const value = String(raw || '').trim();
  if (!value) return null;
  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime())) return direct;
  const match = value.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
  if (!match) return null;
  const d = Number(match[1]);
  const m = Number(match[2]) - 1;
  const yRaw = Number(match[3]);
  const y = yRaw < 100 ? 2000 + yRaw : yRaw;
  const hh = Number(match[4] || 0);
  const mm = Number(match[5] || 0);
  const ss = Number(match[6] || 0);
  const date = new Date(y, m, d, hh, mm, ss);
  return Number.isNaN(date.getTime()) ? null : date;
};

const parseLines = (raw?: string | null) => {
  if (!raw) return [] as any[];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.flatMap((entry: any) => (Array.isArray(entry?.items) ? entry.items : [entry])) : [];
  } catch {
    return [];
  }
};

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

const parseStoredHeaders = (rawHeaders: unknown) => {
  if (!rawHeaders) {
    return [] as Array<{
      id?: number | string;
      designation_fr: string;
      designation_en?: string;
      type_du_champs?: string;
      option?: string;
      value?: string;
    }>;
  }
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

const parseCotationNoteSections = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return [] as Array<{ type: string; notes: string[] }>;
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

const parseClientField = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return {} as Record<string, unknown>;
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

const parsePreviewDetailLines = (row: CotationRow) => {
  const lines = [...parseLines(row.debours), ...parseLines(row.prestations)];
  return lines.map((item: any, index: number) => {
    const qty = Number(item?.qty || 0);
    const up = Number(item?.up || 0);
    const totalHt = Number(item?.totalHt || qty * up);
    const vat = Number(item?.vat || 0);
    const ttc = Number(item?.ttc || totalHt + vat);
    const upBuy = Number(item?.upBuy || 0);
    const buy = Number(item?.buy || qty * upBuy);
    const vatBuy = Number(item?.vatBuy || 0);
    return {
      id: item?.id ?? index,
      category: String(item?.category || item?.category_fr || 'Sans categorie'),
      designation: String(item?.designation || '-'),
      unit: String(item?.unit || '-'),
      hasVat: Boolean(item?.hasVat ?? vat > 0),
      qty,
      up,
      totalHt,
      vat,
      ttc,
      upBuy,
      buy,
      vatBuy,
      marge: Number(item?.marge || ttc - (buy + vatBuy)),
      linkedHeader: item?.linkedHeader ? String(item.linkedHeader) : undefined,
      terminalIds: Array.isArray(item?.terminalIds) ? item.terminalIds : [],
    };
  });
};

const computeFinancial = (row: CotationRow) => {
  const lines = [...parseLines(row.debours), ...parseLines(row.prestations)];
  const vente = lines.reduce((sum, line) => {
    const qty = Number(line?.qty || 0);
    const up = Number(line?.up || 0);
    const totalHt = Number(line?.totalHt || qty * up);
    const vat = Number(line?.vat || 0);
    const ttc = Number(line?.ttc || totalHt + vat);
    return sum + (Number.isFinite(ttc) ? ttc : 0);
  }, 0);
  const achat = lines.reduce((sum, line) => {
    const qty = Number(line?.qty || 0);
    const upBuy = Number(line?.upBuy || 0);
    const buy = Number(line?.buy || qty * upBuy);
    const vatBuy = Number(line?.vatBuy || 0);
    return sum + buy + vatBuy;
  }, 0);
  return { vente, achat, marge: vente - achat };
};

const parseClientName = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return 'Client non renseigne';
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'client_name' in parsed) return String((parsed as any).client_name || raw);
    return raw;
  } catch {
    return raw;
  }
};

const statusGroup = (status?: string) => {
  const key = normalize(String(status || ''));
  if (key.includes('gagn') || key.includes('won')) return 'gagnee';
  if (key.includes('valid') || key.includes('soumis')) return 'validee';
  if (key.includes('rej') || key.includes('annul')) return 'rejetee';
  if (key === 'todo' || key === 'to do') return 'todo';
  if (key === 'draft' || !key) return 'draft';
  return 'encours';
};

export default function Dashboard2({ menuTitle = 'Dashboard 2', onMenuChange }: Dashboard2Props) {
  const { hasPermission } = usePermission();
  const { agent } = useAuth();
  const [rows, setRows] = useState<CotationRow[]>([]);
  const [activeRegion, setActiveRegion] = useState('Global');
  const [selectedMonth, setSelectedMonth] = useState('all');
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, idx) => currentYear - idx);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [cardsViewMode, setCardsViewMode] = useState<'global' | 'services'>('global');
  const [allServices, setAllServices] = useState<string[]>([]);
  const [refreshingRows, setRefreshingRows] = useState(false);
  const [detailModal, setDetailModal] = useState<{ title: string; rows: ScopedEntry[] } | null>(null);
  const [detailModalRegion, setDetailModalRegion] = useState('all');
  const [previewRow, setPreviewRow] = useState<CotationRow | null>(null);
  const [previewHydratedRow, setPreviewHydratedRow] = useState<CotationRow | null>(null);
  const [previewCargoHeaders, setPreviewCargoHeaders] = useState<ReturnType<typeof parseStoredHeaders>>([]);
  const [previewQuotationDetails, setPreviewQuotationDetails] = useState<any[]>([]);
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
      const level1ValidatorEmail = extractValidatorEmail(row.validation_commercial);
      return Boolean(level1ValidatorEmail) && level1ValidatorEmail === currentUserEmail;
    }
    const level2ValidatorEmail = extractValidatorEmail(row.validation_dg);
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
      const level1ValidatorEmail = extractValidatorEmail(row.validation_commercial);
      return Boolean(level1ValidatorEmail) && level1ValidatorEmail === currentUserEmail;
    }
    if (statusKey.includes(normalize('en attente validation niveau 2'))) {
      if (!canValidateLevel2Cotation) return false;
      const level2ValidatorEmail = extractValidatorEmail(row.validation_dg);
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
    setPreviewCargoHeaders((prev: any[]) =>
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
              };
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
      const serializeLine = (line: any, orderInCotation: number) => ({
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
        previewCargoHeaders.map((item: any) => ({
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
      const financial = computeFinancial(row);
      void sendCotationNotification({
        eventType: 'soumission',
        cotationId: Number(row.id || 0) || undefined,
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
        console.warn('Notification email dashboard2 non envoyee:', error);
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
      cotationId: Number(row.id || 0) || undefined,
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
    }).catch((err) => console.warn('Notification validation dashboard2 non envoyee:', err));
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
      cotationId: Number(row.id || 0) || undefined,
      cotationCode: String(row.code || ''),
      statut: 'Rejetée',
      rejectReason: nextReason,
      actorEmail: String(agent?.email || ''),
      actorName: String(agent?.Nom || agent?.email || ''),
      validatorName: String(agent?.Nom || agent?.email || ''),
      recipients: [String(row.gestionnaire_cotation || '')].filter(Boolean),
    }).catch((err) => console.warn('Notification rejet dashboard2 non envoyee:', err));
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
    setRefreshingRows(true);
    try {
      const { data } = await supabase.from('cotation').select('*').order('id', { ascending: false });
      setRows(((data || []) as CotationRow[]).filter((r) => !isTemplateStatus(r.statut)));
      const { data: servicesData } = await supabase.from('services').select('name').order('name', { ascending: true });
      const serviceNames = Array.from(
        new Set(
          (servicesData || [])
            .map((item: any) => String(item?.name || '').trim())
            .filter(Boolean)
        )
      );
      setAllServices(serviceNames);
    } finally {
      setRefreshingRows(false);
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

  const regions = useMemo(
    () => ['Global', ...Array.from(new Set(scopedRowsByPermission.map((r) => String(r.Region || r.region || '').trim()).filter(Boolean)))],
    [scopedRowsByPermission],
  );

  useEffect(() => {
    if (activeRegion !== 'Global' && !regions.includes(activeRegion)) {
      setActiveRegion('Global');
    }
  }, [regions, activeRegion]);

  const scoped = useMemo<ScopedEntry[]>(() => {
    return scopedRowsByPermission
      .map((row) => ({ row, date: parseDate(row.date_reception || row.created_at), financial: computeFinancial(row) }))
      .filter((entry) => {
        if (!entry.date) return false;
        const region = String(entry.row.Region || entry.row.region || '').trim();
        if (activeRegion !== 'Global' && region !== activeRegion) return false;
        if (entry.date.getFullYear() !== selectedYear) return false;
        if (selectedMonth !== 'all' && entry.date.getMonth() !== Number(selectedMonth)) return false;
        return true;
      });
  }, [scopedRowsByPermission, activeRegion, selectedYear, selectedMonth]);

  const cards = useMemo(() => {
    const make = () => ({ count: 0, vente: 0, achat: 0, marge: 0 });
    const recu = make();
    const pendingValidation = make();
    const gagnee = make();
    const todo = make();
    const validated = make();
    const rejetee = make();
    const apply = (target: any, entry: ScopedEntry) => {
      target.count += 1;
      target.vente += entry.financial.vente;
      target.achat += entry.financial.achat;
      target.marge += entry.financial.marge;
    };
    scoped.forEach((entry) => {
      const state = statusGroup(entry.row.statut);
      const statusKey = normalize(String(entry.row.statut || ''));
      const isPendingLevelValidation =
        statusKey.includes(normalize('en attente validation niveau 1')) ||
        statusKey.includes(normalize('en attente validation niveau 2'));
      const isValidatedOnly =
        statusKey === normalize('validee') || statusKey === normalize('validée');
      apply(recu, entry);
      if (isPendingLevelValidation) apply(pendingValidation, entry);
      if (state === 'gagnee') apply(gagnee, entry);
      if (state === 'todo') apply(todo, entry);
      if (isValidatedOnly) apply(validated, entry);
      if (state === 'rejetee') apply(rejetee, entry);
    });
    return [
      { id: 'total', title: 'Total cotation', ...recu },
      { id: 'pendingValidation', title: 'Total cotation en attente de validation', ...pendingValidation },
      { id: 'won', title: 'Total cotation gagnee', ...gagnee },
      { id: 'todo', title: 'Total cotation Todo', ...todo },
      { id: 'validated', title: 'Total cotation validee', ...validated },
      { id: 'rejected', title: 'Total cotation rejetee', ...rejetee },
    ];
  }, [scoped]);
  const serviceCards = useMemo(() => {
    const map = new Map<string, { service: string; count: number; vente: number; achat: number; marge: number }>();
    allServices.forEach((service) => {
      const key = String(service || '').trim();
      if (!key) return;
      map.set(key, { service: key, count: 0, vente: 0, achat: 0, marge: 0 });
    });
    scoped.forEach((entry) => {
      const service = String(entry.row.service_vendu || 'Non renseigne').trim() || 'Non renseigne';
      const current = map.get(service) || { service, count: 0, vente: 0, achat: 0, marge: 0 };
      current.count += 1;
      current.vente += entry.financial.vente;
      current.achat += entry.financial.achat;
      current.marge += entry.financial.marge;
      map.set(service, current);
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count || b.vente - a.vente);
  }, [scoped, allServices]);

  const monthlyData = useMemo(() => {
    const buckets = monthLabels.map((month) => ({ month, total: 0, validated: 0, won: 0, todo: 0 }));
    scoped.forEach((entry) => {
      const m = entry.date!.getMonth();
      const s = statusGroup(entry.row.statut);
      buckets[m].total += 1;
      if (s === 'validee' || s === 'gagnee') buckets[m].validated += 1;
      if (s === 'gagnee') buckets[m].won += 1;
      if (s === 'todo') buckets[m].todo += 1;
    });
    return selectedMonth === 'all' ? buckets : buckets.filter((_, idx) => idx === Number(selectedMonth));
  }, [scoped, selectedMonth]);

  const topClientsData = useMemo(() => {
    const map = new Map<string, number>();
    scoped.forEach((entry) => {
      const client = parseClientName(entry.row.client);
      map.set(client, (map.get(client) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([client, total]) => ({ client, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [scoped]);

  const modeData = useMemo(() => {
    const map = new Map<string, number>();
    scoped.forEach((entry) => {
      const name = String(entry.row['mode de transport'] || 'Non renseigne').trim() || 'Non renseigne';
      map.set(name, (map.get(name) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value], i) => ({
      name,
      value,
      fill: ['#22d3ee', '#f59e0b', '#a3e635', '#f472b6', '#818cf8', '#34d399'][i % 6],
    }));
  }, [scoped]);

  const serviceData = useMemo(() => {
    const map = new Map<string, number>();
    scoped.forEach((entry) => {
      const name = String(entry.row.service_vendu || 'Non renseigne').trim() || 'Non renseigne';
      map.set(name, (map.get(name) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value], i) => ({
      name,
      value,
      fill: ['#60a5fa', '#38bdf8', '#34d399', '#818cf8', '#f472b6', '#f59e0b'][i % 6],
    }));
  }, [scoped]);

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatDateTime = (raw?: string) => {
    const d = parseDate(raw);
    return d ? d.toLocaleString('fr-FR') : String(raw || '-');
  };
  const themedTooltip = {
    contentStyle: {
      background: 'rgba(15, 23, 42, 0.92)',
      border: '1px solid rgba(34, 211, 238, 0.35)',
      borderRadius: '10px',
      color: '#e2e8f0',
      fontSize: '12px',
    },
    labelStyle: { color: '#93c5fd' },
    itemStyle: { color: '#e2e8f0' },
  };

  const getPreparedByLabel = (value?: string) => String(value || '').trim() || '-';

  const computeSummary = (entries: ScopedEntry[]) => {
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

  const detailModalRegions = useMemo(
    () => ['all', ...Array.from(new Set((detailModal?.rows || []).map((entry) => String(entry.row.Region || entry.row.region || '').trim()).filter(Boolean)))],
    [detailModal],
  );

  const detailModalRows = useMemo(() => {
    if (!detailModal) return [];
    const regionFiltered =
      detailModalRegion === 'all'
        ? detailModal.rows
        : detailModal.rows.filter((entry) => String(entry.row.Region || entry.row.region || '').trim() === detailModalRegion);
    return [...regionFiltered].sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  }, [detailModal, detailModalRegion]);

  const exportRowsToExcel = (title: string, entries: ScopedEntry[]) => {
    const excelRows = entries.map((item, index) => ({
      N: index + 1,
      DateReception: formatDateTime(item.row.date_reception || item.row.created_at),
      Code: String(item.row.code || '-'),
      Client: parseClientName(item.row.client),
      Region: String(item.row.Region || item.row.region || '-'),
      ModeTransport: String(item.row['mode de transport'] || '-'),
      Vente: Number(fmt(item.financial.vente).replace(/\s/g, '').replace(',', '.')),
      Achat: Number(fmt(item.financial.achat).replace(/\s/g, '').replace(',', '.')),
      Marge: Number(fmt(item.financial.marge).replace(/\s/g, '').replace(',', '.')),
      Statut: String(item.row.statut || 'Draft'),
    }));
    const worksheet = XLSX.utils.json_to_sheet(excelRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Cotations');
    XLSX.writeFile(workbook, `${title.replace(/\s+/g, '_')}.xlsx`);
  };

  const printRows = (title: string, entries: ScopedEntry[]) => {
    const rowsHtml = entries
      .map(
        (item, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${formatDateTime(item.row.date_reception || item.row.created_at)}</td>
            <td>${String(item.row.code || '-')}</td>
            <td>${parseClientName(item.row.client)}</td>
            <td>${String(item.row.Region || item.row.region || '-')}</td>
            <td>${String(item.row['mode de transport'] || '-')}</td>
            <td style="text-align:right">${fmt(item.financial.vente)}</td>
            <td style="text-align:right">${fmt(item.financial.achat)}</td>
            <td style="text-align:right">${fmt(item.financial.marge)}</td>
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
        <thead><tr><th>N°</th><th>Date reception</th><th>Code</th><th>Client</th><th>Region</th><th>Mode transport</th><th>Vente</th><th>Achat</th><th>Marge</th><th>Statut</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      </body></html>
    `);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0a0f2d] p-5 text-white">
      <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(99,102,241,0.28)_1px,transparent_1px),linear-gradient(90deg,rgba(99,102,241,0.22)_1px,transparent_1px)] [background-size:24px_24px]" />
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 left-1/3 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />

      <div className="relative mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wide">{menuTitle}</h1>
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-200/90">Centre analytique des cotations</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-white/20 bg-white/5 p-1">
            {regions.map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => setActiveRegion(region)}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${activeRegion === region ? 'bg-cyan-500 text-slate-900' : 'text-cyan-100'}`}
              >
                {region}
              </button>
            ))}
          </div>
          <select value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="rounded border border-white/20 bg-white/5 px-2 py-1 text-xs">
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value} className="text-black">
                {m.label}
              </option>
            ))}
          </select>
          <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} className="rounded border border-white/20 bg-white/5 px-2 py-1 text-xs">
            {years.map((y) => (
              <option key={y} value={y} className="text-black">
                {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onMenuChange?.('dashboard')}
            className="inline-flex items-center justify-center p-1 text-cyan-100/90 transition hover:text-white"
            title="Basculer vers Dashboard 1"
          >
            <SunMoon size={14} />
          </button>
          <button
            type="button"
            onClick={() => void refreshDashboardRows()}
            className="inline-flex items-center justify-center p-1 text-cyan-100/90 transition hover:text-white"
            title="Actualiser"
          >
            <RefreshCw size={14} className={refreshingRows ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="relative mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className="md:col-span-2 xl:col-span-3 mb-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCardsViewMode('global')}
            className={`rounded-[1px] border px-3 py-1 text-xs font-semibold transition ${
              cardsViewMode === 'global'
                ? 'border-cyan-400 bg-cyan-500/90 text-slate-900'
                : 'border-cyan-300/30 bg-white/5 text-cyan-100 hover:bg-white/10'
            }`}
          >
            Vue globale
          </button>
          <button
            type="button"
            onClick={() => setCardsViewMode('services')}
            className={`rounded-[1px] border px-3 py-1 text-xs font-semibold transition ${
              cardsViewMode === 'services'
                ? 'border-cyan-400 bg-cyan-500/90 text-slate-900'
                : 'border-cyan-300/30 bg-white/5 text-cyan-100 hover:bg-white/10'
            }`}
          >
            Par services
          </button>
        </div>
        {(cardsViewMode === 'global' ? cards : serviceCards).map((item) => (
          <button
            key={cardsViewMode === 'global' ? (item as { title: string }).title : (item as { service: string }).service}
            type="button"
            onClick={() => {
              if (cardsViewMode === 'services') {
                const serviceName = String((item as { service: string }).service || '').trim();
                const rows = scoped.filter(
                  (entry) => (String(entry.row.service_vendu || 'Non renseigne').trim() || 'Non renseigne') === serviceName
                );
                setDetailModal({ title: `Service: ${serviceName}`, rows });
                setDetailModalRegion('all');
                return;
              }
              const rows = scoped.filter((entry) => {
                const state = statusGroup(entry.row.statut);
                const statusKey = normalize(String(entry.row.statut || ''));
                if ((item as { id: string }).id === 'total') return true;
                if ((item as { id: string }).id === 'pendingValidation') {
                  return (
                    statusKey.includes(normalize('en attente validation niveau 1')) ||
                    statusKey.includes(normalize('en attente validation niveau 2'))
                  );
                }
                if ((item as { id: string }).id === 'won') return state === 'gagnee';
                if ((item as { id: string }).id === 'todo') return state === 'todo';
                if ((item as { id: string }).id === 'validated') {
                  return statusKey === normalize('validee') || statusKey === normalize('validée');
                }
                if ((item as { id: string }).id === 'rejected') return state === 'rejetee';
                return true;
              });
              setDetailModal({ title: (item as { title: string }).title, rows });
              setDetailModalRegion('all');
            }}
            className="rounded-xl border border-cyan-300/20 bg-gradient-to-br from-white/10 to-white/5 p-3 text-left backdrop-blur shadow-[0_0_20px_rgba(34,211,238,0.18)] transition-transform duration-300 hover:scale-[1.02]"
          >
            <p className="text-[11px] uppercase tracking-[0.12em] text-blue-100">
              {cardsViewMode === 'global'
                ? (item as { title: string }).title
                : `Service ${String((item as { service: string }).service || '').trim()}`}
            </p>
            <div className="mt-1 flex items-start justify-between gap-3">
              <div>
                <p className="text-2xl font-bold text-cyan-100">{fmt((item as { vente: number }).vente)}</p>
                <p className="text-[10px] uppercase tracking-wide text-cyan-200/80">USD</p>
              </div>
              <div className="text-right leading-tight">
                <p className="text-2xl font-bold text-emerald-300">{(item as { count: number }).count}</p>
                <p className="text-[10px] uppercase tracking-wide text-emerald-300/90">cotation</p>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-[10px]">
              <div className="rounded bg-white/10 px-2 py-1">
                <p className="text-cyan-100/80">Vente</p>
                <p className="font-semibold text-cyan-100">{fmt((item as { vente: number }).vente)}</p>
              </div>
              <div className="rounded bg-white/10 px-2 py-1">
                <p className="text-cyan-100/80">Achat</p>
                <p className="font-semibold text-cyan-100">{fmt((item as { achat: number }).achat)}</p>
              </div>
              <div className="rounded bg-white/10 px-2 py-1">
                <p className="text-cyan-100/80">Marge</p>
                <p className="font-semibold text-cyan-100">{fmt((item as { marge: number }).marge)}</p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {cardsViewMode === 'global' && (
        <>
      <div className="relative mt-4 rounded-xl border border-cyan-300/20 bg-gradient-to-br from-indigo-900/50 to-slate-900/40 p-4 backdrop-blur shadow-[0_0_24px_rgba(34,211,238,0.16)]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-cyan-100">Stats des Cotations recu par mois</h2>
          <span className="text-xs font-medium text-cyan-200/80">
            Region: {activeRegion} - {selectedMonth === 'all' ? 'Tous' : monthLabels[Number(selectedMonth)]} {selectedYear}
          </span>
        </div>
        <div className="h-[360px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={monthlyData}
              onClick={(state: any) => {
                const activeLabel = String(state?.activeLabel || '');
                const monthIndex = monthLabels.indexOf(activeLabel);
                if (monthIndex < 0) return;
                const rows = scoped.filter((entry) => entry.date?.getMonth() === monthIndex);
                setDetailModal({ title: `Cotations - ${activeLabel}`, rows });
                setDetailModalRegion('all');
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#22d3ee33" />
              <XAxis dataKey="month" stroke="#a5b4fc" tick={{ fontSize: 11 }} />
              <YAxis stroke="#a5b4fc" tick={{ fontSize: 11 }} />
              <Tooltip {...themedTooltip} />
              <Legend />
              <Line type="monotone" dataKey="total" name="Total" stroke="#22d3ee" strokeWidth={2.5} dot={{ r: 2 }} />
              <Line type="monotone" dataKey="validated" name="Validee" stroke="#60a5fa" strokeWidth={2.5} dot={{ r: 2 }} />
              <Line type="monotone" dataKey="won" name="Gagne" stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 2 }} />
              <Line type="monotone" dataKey="todo" name="Todo" stroke="#111827" strokeWidth={2.5} dot={{ r: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="relative mt-4 grid grid-cols-1 gap-5 xl:grid-cols-10">
        <button
          type="button"
          onClick={() => {
            setDetailModal({ title: 'Top 10 clients', rows: scoped });
            setDetailModalRegion('all');
          }}
          className="rounded-xl border border-fuchsia-300/20 bg-gradient-to-br from-indigo-900/50 to-slate-900/40 p-3 text-left backdrop-blur shadow-[0_0_24px_rgba(217,70,239,0.14)] transition-transform duration-300 hover:scale-[1.01] xl:col-span-4"
        >
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-bold text-fuchsia-100">Top 10 des Clients par Demande</h2>
            <span className="rounded-md bg-white/10 px-2 py-1 text-xs font-semibold text-fuchsia-100/80">Cliquer pour detail</span>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topClientsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f472b633" />
                <XAxis dataKey="client" tick={{ fontSize: 10 }} interval={0} angle={-12} textAnchor="end" height={45} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip {...themedTooltip} />
                <Bar dataKey="total" fill="#a3a3a3" radius={[8, 8, 0, 0]} />
                <Line type="monotone" dataKey="total" stroke="#f43f5e" strokeWidth={2} dot={{ r: 3 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </button>

        <div className="rounded-xl border border-emerald-300/20 bg-gradient-to-br from-indigo-900/50 to-slate-900/40 p-3 backdrop-blur shadow-[0_0_24px_rgba(16,185,129,0.16)] xl:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-emerald-100">Repartition par mode de transport</h2>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={modeData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={42} outerRadius={82} paddingAngle={3}>
                  {modeData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip {...themedTooltip} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-300/20 bg-gradient-to-br from-indigo-900/50 to-slate-900/40 p-3 backdrop-blur shadow-[0_0_24px_rgba(16,185,129,0.16)] xl:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-emerald-100">Repartition par service</h2>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={serviceData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={42} outerRadius={82} paddingAngle={3}>
                  {serviceData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip {...themedTooltip} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
        </>
      )}

      {detailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="h-[86vh] w-full max-w-6xl overflow-hidden rounded-xl border border-cyan-300/25 bg-slate-950/95 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-700 px-5 py-4">
              <h3 className="text-lg font-bold text-cyan-100">{detailModal.title}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => printRows(detailModal.title, detailModalRows)}
                  className="rounded-md border border-cyan-500/50 bg-gradient-to-r from-slate-700 to-slate-900 px-3 py-1 text-xs font-semibold text-cyan-100 hover:from-slate-600 hover:to-slate-800"
                >
                  <span className="inline-flex items-center gap-1"><Printer size={13} /> Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportRowsToExcel(detailModal.title, detailModalRows)}
                  className="rounded-md border border-emerald-400/50 bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1 text-xs font-semibold text-white hover:from-emerald-500 hover:to-teal-500"
                >
                  <span className="inline-flex items-center gap-1"><FileSpreadsheet size={13} /> Export Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  className="rounded-md p-1 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-b border-slate-700 bg-slate-900/60 px-5 py-3 md:grid-cols-4">
              <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-cyan-500" />
                  <div>
                    <p className="text-xs text-slate-400">Nombre cotations</p>
                    <p className="font-bold text-slate-100">{detailModalRows.length}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-violet-500" />
                  <div>
                    <p className="text-xs text-slate-400">Vente</p>
                    <p className="font-bold text-slate-100">{fmt(computeSummary(detailModalRows).vente)}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-emerald-500" />
                  <div>
                    <p className="text-xs text-slate-400">Achat</p>
                    <p className="font-bold text-slate-100">{fmt(computeSummary(detailModalRows).achat)}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-fuchsia-500" />
                  <div>
                    <p className="text-xs text-slate-400">Marge</p>
                    <p className="font-bold text-slate-100">{fmt(computeSummary(detailModalRows).marge)}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="h-[calc(86vh-72px)] overflow-auto transition-transform duration-300 hover:scale-[1.01]">
              <div className="border-b border-slate-700 px-5 py-2">
                <div className="inline-flex flex-wrap rounded-lg border border-slate-700 bg-slate-900 p-1">
                  {detailModalRegions.map((region) => (
                    <button
                      key={region}
                      type="button"
                      onClick={() => setDetailModalRegion(region)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                        detailModalRegion === region ? 'bg-cyan-500 text-slate-900' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {region === 'all' ? 'Global' : region}
                    </button>
                  ))}
                </div>
              </div>
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-900 text-xs uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="border-b border-slate-700 px-3 py-2 text-left">N°</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-left">Date reception</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-left">Code</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-left">Client</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-left">Region</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-left">Mode transport</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-right">Vente</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-right">Achat</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-right">Marge</th>
                    <th className="border-b border-slate-700 px-3 py-2 text-left">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {detailModalRows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-3 py-8 text-center text-slate-400">
                        Aucune cotation trouvee pour ce filtre.
                      </td>
                    </tr>
                  ) : (
                    detailModalRows.map((entry, idx) => (
                      <tr key={`${entry.row.id || entry.row.code || idx}`} className="border-b border-slate-800 transition-colors hover:bg-slate-900/70">
                        <td className="px-3 py-2">{idx + 1}</td>
                        <td className="px-3 py-2">{formatDateTime(entry.row.date_reception || entry.row.created_at)}</td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => setPreviewRow(entry.row)}
                            className="font-semibold text-cyan-300 hover:underline"
                          >
                            {String(entry.row.code || '-')}
                          </button>
                        </td>
                        <td className="px-3 py-2">{parseClientName(entry.row.client)}</td>
                        <td className="px-3 py-2">{String(entry.row.Region || entry.row.region || '-')}</td>
                        <td className="px-3 py-2">
                          <span className="inline-flex rounded-full bg-cyan-500/20 px-2 py-0.5 font-semibold text-cyan-200">
                            {String(entry.row['mode de transport'] || '-')}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">{fmt(entry.financial.vente)}</td>
                        <td className="px-3 py-2 text-right">{fmt(entry.financial.achat)}</td>
                        <td className="px-3 py-2 text-right">{fmt(entry.financial.marge)}</td>
                        <td className="px-3 py-2">
                          <span className="inline-flex rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-semibold text-blue-200">
                            {getDisplayStatusLabel(entry.row.statut)}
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
      <CotationPreviewModal
        isOpen={Boolean(previewRow)}
        mode="view"
        isEditMode={previewEditMode}
        row={previewHydratedRow ? { ...previewHydratedRow, note: previewHydratedRow.note ?? undefined } : (previewRow ? { ...previewRow, note: previewRow.note ?? undefined } : null)}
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
          setPreviewCargoHeaders((prev: any[]) => prev.map((item, i) => (i === index ? { ...item, value } : item)))
        }
        onChangeQuotationDetailValue={(index, field, value) =>
          setPreviewQuotationDetails((prev: any[]) =>
            prev.map((item, i) => {
              if (i !== index) return item;
              const parsed = Number(String(value).replace(',', '.').trim());
              if (field === 'unit') return { ...item, unit: value };
              return { ...item, [field]: Number.isFinite(parsed) ? parsed : 0 };
            })
          )
        }
        onToggleQuotationDetailVat={(index) =>
          setPreviewQuotationDetails((prev: any[]) => prev.map((item, i) => (i === index ? { ...item, hasVat: !item.hasVat } : item)))
        }
        onRemoveQuotationDetailLine={(index) =>
          setPreviewQuotationDetails((prev: any[]) => prev.filter((_, i) => i !== index))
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
                            name="dash2-validation-lvl1"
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
                            name="dash2-validation-lvl2"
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
