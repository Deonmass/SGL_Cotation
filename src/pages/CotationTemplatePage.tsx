import { useCallback, useEffect, useMemo, useState } from 'react';
import { Briefcase, FileText, Layers3, MapPin, Plus, ShipWheel } from 'lucide-react';
import Swal from 'sweetalert2';
import { supabase } from '../services/supabase';
import CotationPreviewModal from '../components/CotationPreviewModal';
import CbmCalculationModal from '../components/CbmCalculationModal';
import CotationInfoFormModal from '../components/CotationInfoFormModal';
import TemplateColumnHeader from '../components/TemplateColumnHeader';
import { useAuth } from '../contexts/AuthContext';
import { usePermission } from '../hooks/usePermission';

interface Props {
  menuTitle?: string;
  onNavigateMenu?: (menu: string) => void;
}

const TRANSPORT_MODES = ['Aérien', 'Maritime', 'Routier', 'Ferroviaire', 'Multimodal'];
const VAT_RATE = 0.16;
const DUPLICATE_PREFILL_STORAGE_KEY = 'sgl_cotation_duplicate_prefill_v1';
const toTemplateCodePrefix = (rawCode?: string) => {
  const raw = String(rawCode || '').trim();
  const match = raw.match(/^(?:TEMPLATE-|T-)?(\d{4})/i);
  const sequence = match?.[1] || '0000';
  return `T-${sequence}`;
};

const recomputeLine = (line: any) => {
  const qty = Number.isFinite(Number(line.qty)) ? Number(line.qty) : 0;
  const up = Number.isFinite(Number(line.up)) ? Number(line.up) : 0;
  const upBuy = Number.isFinite(Number(line.upBuy)) ? Number(line.upBuy) : 0;
  const hasVat = Boolean(line.hasVat);
  const totalHt = qty * up;
  const buy = qty * upBuy;
  const vat = hasVat ? totalHt * VAT_RATE : 0;
  const vatBuy = hasVat ? buy * VAT_RATE : 0;
  const ttc = totalHt + vat;
  const marge = totalHt - buy;
  return { ...line, qty, up, upBuy, hasVat, totalHt, buy, vat, vatBuy, ttc, marge };
};

const parseNumericHeaderValue = (value?: string): number => {
  const raw = String(value || '').trim();
  if (!raw) return 0;
  const normalized = raw.replace(/\s+/g, '').replace(/[^\d,.-]/g, '');
  if (!normalized) return 0;
  const lastComma = normalized.lastIndexOf(',');
  const lastDot = normalized.lastIndexOf('.');
  let canonical = normalized;
  if (lastComma >= 0 && lastDot >= 0) {
    canonical = lastComma > lastDot
      ? normalized.replace(/\./g, '').replace(',', '.')
      : normalized.replace(/,/g, '');
  } else if (lastComma >= 0) {
    canonical = normalized.replace(',', '.');
  }
  const parsed = Number(canonical);
  return Number.isFinite(parsed) ? parsed : 0;
};

const applyCifCalculation = (headers: any[]) => {
  const fob = headers.find((item) => String(item.designation_fr || '').toLowerCase().includes('fob'));
  const assurance = headers.find((item) => String(item.designation_fr || '').toLowerCase().includes('assurance'));
  const fret = headers.find((item) => String(item.designation_fr || '').toLowerCase().includes('fret'));
  const cifIndex = headers.findIndex(
    (item) => String(item.option || '').trim() === 'calcul CIF (valeur FOB+Assurance+fret)'
  );
  if (cifIndex < 0) return headers;
  const total = parseNumericHeaderValue(fob?.value) + parseNumericHeaderValue(assurance?.value) + parseNumericHeaderValue(fret?.value);
  return headers.map((item, index) =>
    index === cifIndex ? { ...item, value: total > 0 ? String(total) : '' } : item
  );
};

export default function CotationTemplatePage({ menuTitle = 'Template des cotations', onNavigateMenu }: Props) {
  const { agent } = useAuth();
  const { canView, canCreate, canEdit, hasPermission } = usePermission();
  const canViewTemplate = canView('ao-cotations') && (hasPermission('ao-cotations', 'voir_template') || canView('ao-cotations'));
  const canCreateTemplate = hasPermission('ao-cotations', 'creer_template') || canCreate('ao-cotations');
  const canEditTemplate = hasPermission('ao-cotations', 'modifier_template') || canEdit('ao-cotations');
  const canSaveTemplate = hasPermission('ao-cotations', 'sauvegarder_template') || canEditTemplate;
  const canDuplicateTemplate = hasPermission('ao-cotations', 'dupliquer_template') || hasPermission('ao-cotations', 'dupliquer');
  const [regions, setRegions] = useState<string[]>([]);
  const [services, setServices] = useState<string[]>([]);
  const [clientOptions, setClientOptions] = useState<string[]>([]);
  const [natureCategoryOptions, setNatureCategoryOptions] = useState<string[]>([]);
  const [agentOptionsByRegion, setAgentOptionsByRegion] = useState<Record<string, string[]>>({});
  const [clientIdByName, setClientIdByName] = useState<Record<string, number>>({});
  const [infoPocOptions, setInfoPocOptions] = useState<Array<{ id: number; nom_complet: string; email?: string; contact?: string }>>([]);
  const [selectedInfoPocId, setSelectedInfoPocId] = useState<number | null>(null);
  const [pendingInfoFiles, setPendingInfoFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [duplicatingTemplate, setDuplicatingTemplate] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState<string>('');
  const [selectedService, setSelectedService] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<string>('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [templateMode, setTemplateMode] = useState(true);
  const [templatePreviewEditMode, setTemplatePreviewEditMode] = useState(true);
  const [previewRow, setPreviewRow] = useState<any>(null);
  const [templateCargoHeaders, setTemplateCargoHeaders] = useState<any[]>([]);
  const [templateAvailableNotesByType, setTemplateAvailableNotesByType] = useState<Record<string, string[]>>({});
  const [templateNoteSections, setTemplateNoteSections] = useState<Array<{ type: string; notes: string[] }>>([]);
  const [templateQuotationDetails, setTemplateQuotationDetails] = useState<any[]>([]);
  const [templateTerminalValues, setTemplateTerminalValues] = useState<string[]>([]);
  const [templateTerminalOptions, setTemplateTerminalOptions] = useState<Array<{ id: number; designation: string; mode_transport?: string }>>([]);
  const [showAddNotesModal, setShowAddNotesModal] = useState(false);
  const [selectedNoteKeys, setSelectedNoteKeys] = useState<string[]>([]);
  const [showAddLibellesModal, setShowAddLibellesModal] = useState(false);
  const [addLibelleOptions, setAddLibelleOptions] = useState<any[]>([]);
  const [addLibelleSelectedIds, setAddLibelleSelectedIds] = useState<Array<number | string>>([]);
  const [showCbmModal, setShowCbmModal] = useState(false);
  const [cbmRows, setCbmRows] = useState<Array<{ length: string; width: string; height: string; colis: string; poidsBrut: string }>>([
    { length: '', width: '', height: '', colis: '1', poidsBrut: '0' },
  ]);
  const [savedTemplates, setSavedTemplates] = useState<Array<{ id: number | string; code: string }>>([]);
  const [templateContextMenu, setTemplateContextMenu] = useState<{
    x: number;
    y: number;
    item: { id: number | string; code: string };
  } | null>(null);
  const [templateReadOnly, setTemplateReadOnly] = useState(false);
  const [showInfoEditForm, setShowInfoEditForm] = useState(false);

  useEffect(() => {
    const loadOptions = async () => {
      setLoading(true);
      try {
        const [{ data: regionsData }, { data: servicesData }, { data: clientsData }, { data: natureData }, { data: agentsData }] = await Promise.all([
          supabase.from('regions').select('designation').order('designation', { ascending: true }),
          supabase.from('services').select('name').order('name', { ascending: true }),
          supabase.from('clients').select('id, nom').order('nom', { ascending: true }),
          supabase.from('categorie_nature').select('nature').order('nature', { ascending: true }),
          supabase.from('AGENTS').select('email, REGION').order('email', { ascending: true }),
        ]);
        const regionValues = (regionsData || []).map((row: any) => String(row.designation || '').trim()).filter(Boolean);
        const serviceValues = (servicesData || []).map((row: any) => String(row.name || '').trim()).filter(Boolean);
        const clients = (clientsData || []).map((row: any) => ({
          id: Number(row.id || 0),
          nom: String(row.nom || '').trim(),
        })).filter((row) => row.id > 0 && row.nom);
        setRegions(Array.from(new Set(regionValues)));
        setServices(Array.from(new Set(serviceValues)));
        setClientOptions(Array.from(new Set(clients.map((row) => row.nom))));
        setNatureCategoryOptions(
          Array.from(new Set((natureData || []).map((row: any) => String(row.nature || '').trim()).filter(Boolean)))
        );
        setClientIdByName(
          clients.reduce<Record<string, number>>((acc, row) => {
            acc[row.nom.toLowerCase()] = row.id;
            return acc;
          }, {})
        );
        const nextAgentOptionsByRegion = (agentsData || []).reduce<Record<string, string[]>>((acc, row: any) => {
          const region = String(row.REGION || '').trim();
          const email = String(row.email || '').trim();
          if (!region || !email) return acc;
          if (!acc[region]) acc[region] = [];
          if (!acc[region].includes(email)) acc[region].push(email);
          return acc;
        }, {});
        setAgentOptionsByRegion(nextAgentOptionsByRegion);
      } finally {
        setLoading(false);
      }
    };
    void loadOptions();
  }, []);

  const orderedModes = useMemo(() => TRANSPORT_MODES, []);
  const normalizeKey = (value?: string) =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const parseSequence = (code: string, prefix: string) => {
    const upper = String(code || '').toUpperCase();
    if (!upper.startsWith(`${prefix}-`)) return 0;
    const match = upper.match(new RegExp(`^${prefix}-(\\d+)`));
    return match ? Number(match[1] || 0) : 0;
  };
  const parseStoredFiles = (value?: string) => {
    const raw = String(value || '').trim();
    if (!raw) return [] as string[];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((v) => String(v || '').trim()).filter(Boolean);
    } catch {
      return [];
    }
  };
  const sanitizeFileName = (rawName: string) => String(rawName || '').replace(/[^\w.\-]/g, '_');
  const parseClientName = (value?: string | null) => {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return String((parsed as any).client_name || '').trim();
      return raw;
    } catch {
      return raw;
    }
  };
  const toDateTimeLocalValue = (value?: string) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 16);
  };
  const loadPocOptionsForClient = useCallback(async (clientName?: string) => {
    const key = String(clientName || '').trim().toLowerCase();
    const clientId = clientIdByName[key] || 0;
    if (!clientId) {
      setInfoPocOptions([]);
      setSelectedInfoPocId(null);
      return;
    }
    const { data } = await supabase
      .from('client_poc')
      .select('id, nom_complet, email, contact')
      .eq('id_client', clientId)
      .order('nom_complet', { ascending: true });
    const options = (data || []).map((row: any) => ({
      id: Number(row.id),
      nom_complet: String(row.nom_complet || ''),
      email: String(row.email || ''),
      contact: String(row.contact || ''),
    }));
    setInfoPocOptions(options);
    setSelectedInfoPocId(options[0]?.id ?? null);
  }, [clientIdByName]);

  const serializeLineForStorage = (line: any, orderInCotation: number) => ({
    id: line.id,
    category: line.category || 'Sans categorie',
    category_fr: line.category_fr ?? line.category,
    category_en: line.category_en,
    designation: line.designation,
    designation_en: line.designation_en,
    unit: line.unit,
    uomSymbol: line.uomSymbol,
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

  const stringifyNoteSections = (sections: Array<{ type: string; notes: string[] }>) => {
    const cleaned = sections
      .map((section) => ({
        type: String(section.type || '').trim(),
        notes: Array.from(new Set((section.notes || []).map((n) => String(n || '').trim()).filter(Boolean))),
      }))
      .filter((section) => section.type && section.notes.length > 0);
    return cleaned.length > 0 ? JSON.stringify(cleaned) : null;
  };

  const parseStoredNoteSections = (raw?: string | null): Array<{ type: string; notes: string[] }> => {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((entry: any) => ({
          type: String(entry?.type || '').trim(),
          notes: Array.isArray(entry?.notes)
            ? entry.notes.map((n: any) => String(n || '').trim()).filter(Boolean)
            : [],
        }))
        .filter((entry) => entry.type && entry.notes.length > 0);
    } catch {
      return [];
    }
  };

  const parseStoredQuotationLines = (raw?: string | null): any[] => {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      const unpacked = Array.isArray(parsed)
        ? parsed.flatMap((entry: any) => (Array.isArray(entry?.items) ? entry.items : [entry]))
        : [];
      return unpacked.map((item: any) =>
        recomputeLine({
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
          upBuy: Number(item?.upBuy || 0),
          linkedHeader: item?.linkedHeader ? String(item.linkedHeader) : undefined,
          terminalIds: Array.isArray(item?.terminalIds) ? item.terminalIds : [],
        })
      );
    } catch {
      return [];
    }
  };

  const buildNextCode = async (prefix: 'TEMPLATE' | 'SGL') => {
    const { data } = await supabase.from('cotation').select('code').order('id', { ascending: false }).limit(400);
    const year = String(new Date().getFullYear()).slice(-2);
    const maxSeq = (data || []).reduce((max, row: any) => {
      const seq = parseSequence(String(row.code || ''), prefix);
      return seq > max ? seq : max;
    }, 0);
    const next = String(maxSeq + 1).padStart(4, '0');
    return `${prefix}-${next}-${year}`;
  };

  const openTemplatePreview = async () => {
    const code = await buildNextCode('TEMPLATE');
    const nowIso = new Date().toISOString();
    setTemplateMode(true);
    setTemplatePreviewEditMode(true);
    setTemplateReadOnly(false);
    setPreviewRow({
      code: toTemplateCodePrefix(code),
      Region: selectedRegion,
      region: selectedRegion,
      service_vendu: selectedService,
      mouvement: 'Import',
      Langue: 'Français',
      langue: 'Français',
      statut: 'template',
      client: 'XXXXXXXXXX',
      gestionnaire_cotation: 'XXXXXXXXXX',
      created_at: nowIso,
      'Réference mail': 'XXXXXXXXXX',
      validité: '0',
      devise: 'USD',
      nature: 'XXXXXXXXXX',
      categorie_nature: 'XXXXXXXXXX',
      Scope: 'XXXXXXXXXX',
      'mode de transport': selectedMode,
      note: 'XXXXXXXXXX',
      hasfile: '',
    });
    setPreviewOpen(true);
  };

  const saveCurrentPreview = async () => {
    if (!previewRow) return;
    setSavingTemplate(true);
    try {
      const status = templateMode ? 'template' : 'Draft';
      const { data: categoriesRef } = await supabase.from('categorie_libelle').select('categorie, categorie_eng, type');
      const byCategoryType = (line: any) => {
        const raw = String(line.category || '').trim().toLowerCase();
        const match = (categoriesRef || []).find((item: any) => {
          const fr = String(item.categorie || '').trim().toLowerCase();
          const en = String(item.categorie_eng || '').trim().toLowerCase();
          return raw === fr || raw === en;
        });
        return normalizeKey(String(match?.type || 'Débours'));
      };
      const orderedLines = (templateQuotationDetails || []).map((line, index) => ({ line, index }));
      const isExonerationRegime = templateCargoHeaders.some((header) => {
        const key = normalizeKey(`${header.designation_fr || ''} ${header.designation_en || ''}`);
        const value = normalizeKey(String(header.value || ''));
        return key.includes('regime') && value.includes('exoneration');
      });
      const buildJsonForType = (targetType: 'debours' | 'prestation') =>
        JSON.stringify(
          Object.entries(
            orderedLines
              .filter(({ line }) => {
                const lineType = byCategoryType(line);
                return targetType === 'debours'
                  ? lineType.includes(normalizeKey('debours'))
                  : lineType.includes(normalizeKey('prestation'));
              })
              .reduce<Record<string, ReturnType<typeof serializeLineForStorage>[]>>((acc, { line, index }) => {
                const key = line.category || 'Sans categorie';
                if (!acc[key]) acc[key] = [];
                const lineForStorage = isExonerationRegime ? { ...line, hasVat: false } : line;
                acc[key].push(serializeLineForStorage(lineForStorage, index));
                return acc;
              }, {})
          ).map(([category, items]) => ({ category, items }))
        );
      const nextNote = stringifyNoteSections(templateNoteSections);
      const nextHeaders = templateCargoHeaders.map((header) => ({
        id: header.id ?? null,
        designation_fr: String(header.designation_fr || header.designation_en || '').trim() || null,
        designation_en: String(header.designation_en || '').trim() || null,
        type_du_champs: String(header.type_du_champs || '').trim() || null,
        option: String(header.option || '').trim() || null,
        value: header.value != null ? String(header.value) : null,
      }));
      let nextHasFile: string | null = previewRow?.hasfile ? String(previewRow.hasfile) : null;
      if (pendingInfoFiles.length > 0) {
        const existing = parseStoredFiles(previewRow?.hasfile);
        const uploaded: string[] = [];
        for (const file of pendingInfoFiles) {
          const safeName = sanitizeFileName(file.name);
          const filePath = `${String(previewRow.code || 'cotation')}/${Date.now()}-${safeName}`;
          const { error: uploadError } = await supabase.storage.from('cotation_docs_filles').upload(filePath, file, { upsert: false });
          if (!uploadError) uploaded.push(filePath);
        }
        const merged = [...existing, ...uploaded];
        nextHasFile = merged.length > 0 ? JSON.stringify(merged) : null;
      }
      const selectedPoc = infoPocOptions.find((p) => p.id === selectedInfoPocId) || null;
      const nextClientValue = templateMode
        ? 'XXXXXXXXXX'
        : JSON.stringify({
            client_name: String(previewRow.client || '').trim() || null,
            poc_name: selectedPoc?.nom_complet || null,
            poc_phone: selectedPoc?.contact || null,
            poc_email: selectedPoc?.email || null,
          });
      const payload = {
        code: previewRow.code || null,
        Scope: templateMode ? 'XXXXXXXXXX' : (previewRow.Scope || null),
        region: previewRow.Region || previewRow.region || selectedRegion || null,
        devise: previewRow.devise || 'USD',
        service_vendu: previewRow.service_vendu || selectedService || null,
        gestionnaire_cotation: templateMode ? 'XXXXXXXXXX' : (previewRow.gestionnaire_cotation || agent?.email || null),
        nature: templateMode ? 'XXXXXXXXXX' : (previewRow.nature || null),
        categorie_nature: templateMode ? 'XXXXXXXXXX' : (previewRow.categorie_nature || null),
        client: nextClientValue,
        mouvement: previewRow.mouvement || null,
        'mode de transport': previewRow['mode de transport'] || selectedMode || null,
        'Réference mail': templateMode ? 'XXXXXXXXXX' : (previewRow['Réference mail'] || null),
        note: nextNote,
        headers: nextHeaders.length > 0 ? JSON.stringify(nextHeaders) : null,
        debours: buildJsonForType('debours'),
        prestations: buildJsonForType('prestation'),
        deadline: templateMode ? null : (previewRow.deadline || previewRow.Deadline || null),
        langue: previewRow.Langue || previewRow.langue || null,
        validité: previewRow.validité || '0',
        statut: status,
        validation_commercial: null,
        validation_operation: null,
        validation_dg: null,
        hasfile: nextHasFile,
        created_at: templateMode ? new Date().toISOString() : (previewRow.created_at || new Date().toISOString()),
        updated_at: new Date().toISOString(),
      };
      if (templateMode) {
        let existingId = Number(previewRow.id || 0);
        if (!existingId && previewRow.code) {
          const { data: existingByCode } = await supabase
            .from('cotation')
            .select('id')
            .eq('code', String(previewRow.code))
            .limit(1)
            .maybeSingle();
          existingId = Number(existingByCode?.id || 0);
        }
        if (existingId) {
          const { error } = await supabase
            .from('cotation')
            .update({ ...payload, updated_at: new Date().toISOString() })
            .eq('id', existingId);
          if (error) throw error;
          setPreviewRow((prev: any) => (prev ? { ...prev, id: existingId } : prev));
        } else {
          const { data: inserted, error } = await supabase
            .from('cotation')
            .insert(payload)
            .select('id')
            .single();
          if (error) throw error;
          setPreviewRow((prev: any) => (prev ? { ...prev, id: inserted?.id } : prev));
        }
      } else {
        const existingId = Number(previewRow.id || 0);
        if (existingId > 0) {
          const { error } = await supabase
            .from('cotation')
            .update({ ...payload, updated_at: new Date().toISOString() })
            .eq('id', existingId);
          if (error) throw error;
        } else {
          const { data: inserted, error } = await supabase
            .from('cotation')
            .insert(payload)
            .select('id')
            .single();
          if (error) throw error;
          setPreviewRow((prev: any) => (prev ? { ...prev, id: inserted?.id } : prev));
        }
      }
      await loadSavedTemplates();
      setPendingInfoFiles([]);
      setPreviewRow((prev: any) =>
        prev
          ? {
              ...prev,
              headers: nextHeaders.length > 0 ? JSON.stringify(nextHeaders) : null,
              hasfile: nextHasFile,
              statut: status,
            }
          : prev
      );
      if (isExonerationRegime) {
        setTemplateQuotationDetails((prev) => prev.map((line) => recomputeLine({ ...line, hasVat: false })));
      }
    } finally {
      setSavingTemplate(false);
    }
  };

  const duplicateCurrentTemplate = async () => {
    if (!previewRow) return;
    setDuplicatingTemplate(true);
    try {
      const duplicatedCode = await buildNextCode('SGL');
      const nowIso = new Date().toISOString();
      const nextRow: any = {
        code: duplicatedCode,
        Scope: previewRow.Scope || previewRow.scope || '',
        Region: previewRow.Region || previewRow.region || selectedRegion || '',
        Deadline: String(previewRow.Deadline || previewRow.deadline || '').slice(0, 10),
        Langue: previewRow.Langue || previewRow.langue || 'Français',
        date_reception: nowIso,
        validité: previewRow.validité || '0',
        devise: previewRow.devise || 'USD',
        service_vendu: previewRow.service_vendu || selectedService || '',
        gestionnaire_cotation: previewRow.gestionnaire_cotation || agent?.email || '',
        nature: previewRow.nature || '',
        categorie_nature: previewRow.categorie_nature || '',
        client: parseClientName(previewRow.client),
        mouvement: previewRow.mouvement || 'Import',
        'mode de transport': previewRow['mode de transport'] || selectedMode || '',
        'Réference mail': previewRow['Réference mail'] || '',
        note: previewRow.note || null,
        headers: previewRow.headers || null,
        debours: previewRow.debours || null,
        prestations: previewRow.prestations || null,
        duplicate_source: 'template',
      };
      try {
        sessionStorage.setItem(DUPLICATE_PREFILL_STORAGE_KEY, JSON.stringify(nextRow));
      } catch {
        // No-op if storage is unavailable
      }
      onNavigateMenu?.('ao-cotations-nouvelle');
    } finally {
      setDuplicatingTemplate(false);
    }
  };

  const parseTemplateCodePrefix = (code: string) => {
    const raw = String(code || '').trim();
    const modernMatch = raw.match(/^(T-\d{4})(?:-(.*))?$/i);
    if (modernMatch) return modernMatch[1];
    const legacyMatch = raw.match(/^(TEMPLATE-\d{4}-\d{2})(?:-(.*))?$/i);
    if (legacyMatch) return legacyMatch[1];
    const fallback = raw.split('-').slice(0, 2).join('-');
    return fallback || raw;
  };

  const renameTemplate = async (item: { id: number | string; code: string }) => {
    const prefix = parseTemplateCodePrefix(item.code);
    const { isConfirmed, value } = await Swal.fire({
      title: 'Renommer le template',
      input: 'text',
      inputLabel: `Nouveau nom (préfixe conservé: ${prefix})`,
      inputPlaceholder: 'Saisir le nouveau nom',
      inputValue: '',
      showCancelButton: true,
      confirmButtonText: 'Renommer',
      cancelButtonText: 'Annuler',
      inputValidator: (inputValue) => {
        const cleaned = String(inputValue || '').trim();
        if (!cleaned) return 'Le nom est requis.';
        return null;
      },
    });
    if (!isConfirmed) return;
    const suffix = String(value || '').trim();
    if (!suffix) return;
    const nextCode = `${prefix}-${suffix}`;
    const { error } = await supabase
      .from('cotation')
      .update({ code: nextCode, updated_at: new Date().toISOString() })
      .eq('id', item.id);
    if (error) {
      await Swal.fire('Erreur', error.message || 'Impossible de renommer le template.', 'error');
      return;
    }
    setSavedTemplates((prev) => prev.map((entry) => (String(entry.id) === String(item.id) ? { ...entry, code: nextCode } : entry)));
    setPreviewRow((prev: any) => (prev && String(prev.id) === String(item.id) ? { ...prev, code: nextCode } : prev));
  };

  const deleteTemplate = async (item: { id: number | string; code: string }) => {
    const result = await Swal.fire({
      title: 'Supprimer ce template ?',
      text: item.code,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
      confirmButtonColor: '#dc2626',
    });
    if (!result.isConfirmed) return;
    const { error } = await supabase.from('cotation').delete().eq('id', item.id);
    if (error) {
      await Swal.fire('Erreur', error.message || 'Suppression impossible.', 'error');
      return;
    }
    setSavedTemplates((prev) => prev.filter((entry) => String(entry.id) !== String(item.id)));
    if (String(previewRow?.id || '') === String(item.id)) {
      setPreviewRow(null);
      setPreviewOpen(false);
    }
  };

  const editTemplateFromMenu = async (item: { id: number | string; code: string }) => {
    await openExistingTemplate(item.id);
    setTemplateReadOnly(false);
    setTemplatePreviewEditMode(true);
  };

  const openExistingTemplate = async (templateId: number | string) => {
    const { data, error } = await supabase.from('cotation').select('*').eq('id', templateId).single();
    if (error || !data) return;
    const row: any = data;
    setTemplateMode(true);
    setTemplatePreviewEditMode(false);
    setTemplateReadOnly(true);
    setPreviewRow({
      ...row,
      Region: row.Region || row.region || selectedRegion,
      region: row.region || row.Region || selectedRegion,
      Langue: row.Langue || row.langue || 'Français',
      langue: row.langue || row.Langue || 'Français',
      'mode de transport': row['mode de transport'] || selectedMode,
    });
    const parsedHeaders = (() => {
      try {
        const h = typeof row.headers === 'string' ? JSON.parse(row.headers) : row.headers;
        return Array.isArray(h) ? h : [];
      } catch {
        return [];
      }
    })();
    setTemplateCargoHeaders(parsedHeaders);
    const storedNotes = parseStoredNoteSections(row.note);
    if (storedNotes.length > 0) {
      setTemplateNoteSections(storedNotes);
      setTemplateAvailableNotesByType(
        storedNotes.reduce<Record<string, string[]>>((acc, section) => {
          acc[section.type] = section.notes;
          return acc;
        }, {})
      );
    }
    const deboursLines = parseStoredQuotationLines(row.debours);
    const prestationLines = parseStoredQuotationLines(row.prestations);
    setTemplateQuotationDetails([...deboursLines, ...prestationLines]);
    setPreviewOpen(true);
  };

  const loadTemplateHeadersAndNotes = useCallback(async () => {
    if (!previewOpen || !previewRow) return;
      const modeKey = normalizeKey(String(previewRow['mode de transport'] || selectedMode || ''));
      const langRaw = normalizeKey(String(previewRow.Langue || previewRow.langue || ''));
      const isEnglish = langRaw.includes('anglais') || langRaw.includes('english') || langRaw === 'en';
      const modeMatches = (candidateRaw?: string) => {
        const candidate = normalizeKey(String(candidateRaw || ''));
        if (!candidate || !modeKey) return true;
        return candidate === modeKey || candidate.includes(modeKey) || modeKey.includes(candidate);
      };

      const [{ data: headersRows }, { data: noteTypeRows }, { data: notesRows }, { data: sglAccounts }, { data: allLibelles }, { data: terminalsData }, { data: categoriesRef }] = await Promise.all([
        supabase
          .from('headers')
          .select('id, designation_fr, designation_en, "Type du champs", option, "Mode transport"')
          .order('id', { ascending: true }),
        supabase.from('note_type').select('Type_fr, Type_eng').order('Type_fr', { ascending: true }),
        supabase
          .from('notes')
          .select('Type, Note_fr, Note_eng, "Mode transport", "Id"')
          .order('Type', { ascending: true })
          .order('Id', { ascending: true }),
        supabase.from('COMPTES').select('Fournisseur, Banque, Compte, devise, SGL').eq('SGL', true).order('id', { ascending: true }),
        supabase.from('libelle').select('charge, charge_eng, mode_transport, Categorie').order('charge', { ascending: true }),
        supabase.from('terminaux').select('id, designation, mode_transport').order('designation', { ascending: true }),
        supabase.from('categorie_libelle').select('categorie, categorie_eng, type'),
      ]);

      const storedHeaders = (() => {
        try {
          const parsed = typeof previewRow?.headers === 'string' ? JSON.parse(previewRow.headers) : previewRow?.headers;
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })();
      const savedByKey = new Map(
        storedHeaders.map((item: any) => [
          `${String(item.id ?? '')}::${String(item.designation_fr || '').toLowerCase()}`,
          String(item.value || ''),
        ])
      );
      const mappedHeaders = (headersRows || [])
        .filter((row: any) => modeMatches(String(row['Mode transport'] || '')))
        .map((row: any) => ({
          id: row.id,
          designation_fr: String(row.designation_fr || row.designation_en || '').trim(),
          designation_en: String(row.designation_en || '').trim(),
          type_du_champs: String(row['Type du champs'] || 'Zone de saisie').trim(),
          option: String(row.option || '').trim(),
          value:
            savedByKey.get(`${String(row.id ?? '')}::${String(row.designation_fr || row.designation_en || '').trim().toLowerCase()}`) ??
            '',
        }));
      const extras = storedHeaders.filter(
        (saved: any) =>
          !mappedHeaders.some(
            (item: any) =>
              String(item.id ?? '') === String(saved.id ?? '') &&
              String(item.designation_fr || '').toLowerCase() === String(saved.designation_fr || '').toLowerCase()
          )
      );
      setTemplateCargoHeaders(applyCifCalculation([...mappedHeaders, ...extras]));

      const grouped: Record<string, string[]> = {};
      const canonicalNoteType = (value?: string) => {
        const raw = String(value || '').trim();
        const key = normalizeKey(raw);
        if (key.includes('exclusion')) return 'Exclusions';
        if (key.includes('compte') && key.includes('banc')) return 'Comptes bancaires';
        if (key.includes('note')) return 'Note';
        if (key.includes('document') && key.includes('requis')) return 'Documents requis';
        return raw || 'Note';
      };
      (noteTypeRows || []).forEach((row: any) => {
        const typeName = canonicalNoteType(String(row.Type_fr || row.Type_eng || ''));
        if (typeName && !grouped[typeName]) grouped[typeName] = [];
      });
      (notesRows || []).forEach((row: any) => {
        if (!modeMatches(String(row['Mode transport'] || ''))) return;
        const typeName = canonicalNoteType(String(row.Type || '').trim());
        const noteText = String(isEnglish ? (row.Note_eng || row.Note_fr || '') : (row.Note_fr || row.Note_eng || '')).trim();
        if (!typeName || !noteText) return;
        if (!grouped[typeName]) grouped[typeName] = [];
        if (!grouped[typeName].includes(noteText)) grouped[typeName].push(noteText);
      });
      const bankLines = (sglAccounts || []).map((row: any) => {
        const fournisseur = String(row.Fournisseur || '').trim();
        const banque = String(row.Banque || '').trim();
        const compte = String(row.Compte || '').trim();
        const devise = String(row.devise || '').trim();
        return [fournisseur, banque, compte, devise].filter(Boolean).join(' - ');
      }).filter(Boolean);
      if (!grouped['Comptes bancaires']) grouped['Comptes bancaires'] = [];
      bankLines.forEach((line) => {
        if (!grouped['Comptes bancaires'].includes(line)) grouped['Comptes bancaires'].push(line);
      });
      (allLibelles || []).forEach((row: any) => {
        const categoryKey = normalizeKey(String(row.Categorie || ''));
        if (!categoryKey.includes('exclu')) return;
        if (!modeMatches(String(row.mode_transport || ''))) return;
        const label = String(isEnglish ? (row.charge_eng || row.charge || '') : (row.charge || row.charge_eng || '')).trim();
        if (!label) return;
        if (!grouped['Exclusions']) grouped['Exclusions'] = [];
        if (!grouped['Exclusions'].includes(label)) grouped['Exclusions'].push(label);
      });
      setTemplateAvailableNotesByType(grouped);
      setTemplateNoteSections(
        Object.entries(grouped).map(([type, notes]) => ({ type, notes }))
      );

      const { data: libelleRows } = await supabase
        .from('libelle')
        .select('*')
        .order('id', { ascending: true });
      const modeRowKey = modeKey;
      const mouvementKey = normalizeKey(String(previewRow.mouvement || ''));
      const filteredLibelles = (libelleRows || []).filter((row: any) => {
        const rowMode = normalizeKey(String(row.mode_transport || ''));
        const rowMouvement = normalizeKey(String(row.mouvement || ''));
        const modeMatch = !rowMode || !modeRowKey || rowMode === modeRowKey || rowMode.includes(modeRowKey) || modeRowKey.includes(rowMode);
        const mouvementMatch = !rowMouvement || !mouvementKey || rowMouvement === mouvementKey || rowMouvement.includes(mouvementKey) || mouvementKey.includes(rowMouvement);
        return modeMatch && mouvementMatch;
      });
      const mappedLibelles = filteredLibelles.map((row: any, index: number) =>
        recomputeLine({
          id: Number(row.id || index + 1),
          category: String(row.Categorie || 'Sans categorie'),
          category_type: (() => {
            const raw = String(row.Categorie || '').trim().toLowerCase();
            const match = (categoriesRef || []).find((item: any) => {
              const fr = String(item.categorie || '').trim().toLowerCase();
              const en = String(item.categorie_eng || '').trim().toLowerCase();
              return raw === fr || raw === en;
            });
            return String(match?.type || 'Débours');
          })(),
          designation: String(row.charge || ''),
          designation_en: String(row.charge_eng || ''),
          unit: String(row.uom || ''),
          qty: 1,
          up: Number(row.montant_vente || 0),
          upBuy: Number(row.montant_achat || 0),
          hasVat: Boolean(row.tva),
          linkedHeader: String(row.linkedheader || ''),
        })
      );
      setAddLibelleOptions(mappedLibelles);
      const hasStoredLines =
        Boolean(String(previewRow?.debours || '').trim()) ||
        Boolean(String(previewRow?.prestations || '').trim());
      if (!hasStoredLines) {
        setTemplateQuotationDetails(mappedLibelles);
      }
      const terminals = (terminalsData || []).map((row: any) => ({
        id: Number(row.id),
        designation: String(row.designation || ''),
        mode_transport: String(row.mode_transport || ''),
      }));
      setTemplateTerminalOptions(terminals);
      setTemplateTerminalValues(terminals.map((item) => item.designation).filter(Boolean));
  }, [previewOpen, previewRow, selectedMode]);

  const loadSavedTemplates = useCallback(async () => {
    if (!selectedRegion || !selectedService || !selectedMode) {
      setSavedTemplates([]);
      return;
    }
    const { data } = await supabase
      .from('cotation')
      .select('id, code, region, service_vendu, "mode de transport", statut')
      .eq('statut', 'template')
      .order('id', { ascending: false });
    const modeKey = normalizeKey(selectedMode);
    const rows = (data || []).filter((row: any) => {
      const regionOk = String(row.region || '').trim() === selectedRegion;
      const serviceOk = String(row.service_vendu || '').trim() === selectedService;
      const rowMode = normalizeKey(String(row['mode de transport'] || ''));
      const modeOk = !rowMode || rowMode === modeKey || rowMode.includes(modeKey) || modeKey.includes(rowMode);
      return regionOk && serviceOk && modeOk;
    });
    setSavedTemplates(
      rows.map((row: any) => ({ id: row.id, code: String(row.code || `template-${row.id}`) }))
    );
  }, [selectedRegion, selectedService, selectedMode]);

  useEffect(() => {
    void loadTemplateHeadersAndNotes();
  }, [loadTemplateHeadersAndNotes]);

  useEffect(() => {
    void loadSavedTemplates();
  }, [loadSavedTemplates]);

  useEffect(() => {
    if (!templateContextMenu) return;
    const closeMenu = () => setTemplateContextMenu(null);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };
    document.addEventListener('click', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [templateContextMenu]);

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
    setTemplateCargoHeaders((prev) =>
      prev.map((header) => {
        const key = normalizeKey(`${header.designation_fr || ''} ${header.designation_en || ''}`);
        if (key.includes('volume') || key.includes('cbm')) return { ...header, value: String(Number(totals.volume.toFixed(4))) };
        if (key.includes('poids brut') || key.includes('gross')) return { ...header, value: String(Number(totals.brut.toFixed(4))) };
        if (key.includes('poids net') || key.includes('net')) return { ...header, value: String(Number(net.toFixed(4))) };
        return header;
      })
    );
    setShowCbmModal(false);
  };

  if (!canViewTemplate) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Vous n&apos;avez pas la permission d&apos;accéder aux templates.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">{menuTitle}</h1>
        <p className="text-sm text-slate-600">Sélectionnez une région puis un service pour configurer les templates.</p>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Chargement...</div>
      ) : (
        <div className="grid min-h-[calc(100vh-9rem)] grid-cols-1 gap-4 xl:grid-cols-10">
          <section className="border border-slate-200 bg-white xl:col-span-2">
            <TemplateColumnHeader icon={<MapPin size={14} />} title="Région" />
            <div className="space-y-2 p-3">
              {regions.map((region, index) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => {
                    setSelectedRegion(region);
                    setSelectedService('');
                    setSelectedMode('');
                  }}
                  style={{ transitionDelay: `${index * 20}ms` }}
                  className={`w-full border-l-4 px-3 py-3 text-left text-sm transition-all duration-300 ${
                    selectedRegion === region
                      ? 'translate-x-0 border-l-indigo-500 border-indigo-200 bg-indigo-50 text-indigo-700 shadow-sm'
                      : 'border-l-slate-300 border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:translate-x-1'
                  }`}
                >
                  <div className="font-semibold">{region}</div>
                  <div className="text-[11px] text-slate-500">Cliquer pour charger les services</div>
                </button>
              ))}
            </div>
          </section>

          {selectedRegion && (
            <section key={`col-service-${selectedRegion}`} className="border border-slate-200 bg-white xl:col-span-2 animate-in slide-in-from-left-3 fade-in duration-300">
              <TemplateColumnHeader icon={<Briefcase size={14} />} title="Service" />
              <div key={`service-${selectedRegion}`} className="space-y-2 p-3">
                {services.map((service, index) => (
                  <button
                    key={service}
                    type="button"
                    onClick={() => {
                      setSelectedService(service);
                      setSelectedMode('');
                    }}
                    style={{ transitionDelay: `${index * 20}ms` }}
                    className={`w-full border-l-4 px-3 py-3 text-left text-sm transition-all duration-300 ${
                      selectedService === service
                        ? 'translate-x-0 border-l-emerald-500 border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm'
                        : 'border-l-slate-300 border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:translate-x-1'
                    }`}
                  >
                    <div className="font-semibold">{service}</div>
                    <div className="text-[11px] text-slate-500">Cliquer pour choisir un mode</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {selectedRegion && selectedService && (
            <section key={`col-mode-${selectedRegion}-${selectedService}`} className="border border-slate-200 bg-white xl:col-span-2 animate-in slide-in-from-left-3 fade-in duration-300">
              <TemplateColumnHeader icon={<ShipWheel size={14} />} title="Mode de transport" />
              <div key={`mode-${selectedRegion}-${selectedService}`} className="space-y-2 p-3">
                {orderedModes.map((mode, index) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSelectedMode(mode)}
                    style={{ transitionDelay: `${index * 30}ms` }}
                    className={`w-full border-l-4 px-3 py-3 text-left text-sm transition-all duration-300 ${
                      selectedMode === mode
                        ? 'translate-x-0 border-l-violet-500 border-violet-200 bg-violet-50 text-violet-700 shadow-sm'
                        : 'border-l-slate-300 border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:translate-x-1'
                    }`}
                  >
                    <div className="font-semibold">{mode}</div>
                    <div className="text-[11px] text-slate-500">Cliquer pour afficher les templates</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {selectedRegion && selectedService && selectedMode && (
            <section key={`col-template-${selectedRegion}-${selectedService}-${selectedMode}`} className="border border-slate-200 bg-white xl:col-span-4 animate-in slide-in-from-right-4 fade-in duration-300">
              <TemplateColumnHeader icon={<Layers3 size={14} />} title="Liste des template" />
              <div className="space-y-3 p-3">
                <div className="border-2 border-dashed border-indigo-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={() => void openTemplatePreview()}
                      disabled={!canCreateTemplate}
                      className="inline-flex flex-col items-center gap-1 border-2 border-dashed border-indigo-400 px-5 py-4 text-indigo-600 transition-all hover:scale-110 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus size={20} />
                      <span className="text-xs font-semibold">Ajouter</span>
                    </button>
                    {savedTemplates.map((item) => (
                      <button
                        key={String(item.id)}
                        type="button"
                        onClick={() => void openExistingTemplate(item.id)}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          setTemplateContextMenu({
                            x: event.clientX,
                            y: event.clientY,
                            item,
                          });
                        }}
                        className="inline-flex min-w-[120px] flex-col items-center justify-center gap-1 px-2 py-1 text-slate-700 transition-transform hover:scale-110 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                        title={item.code}
                        disabled={!canViewTemplate}
                      >
                        <FileText size={36} />
                        <span className="max-w-[120px] truncate text-[10px] font-semibold">{item.code}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
      {templateContextMenu && (
        <div
          className="fixed z-[120] min-w-[180px] border border-slate-200 bg-white p-1 shadow-2xl"
          style={{ left: templateContextMenu.x, top: templateContextMenu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              void editTemplateFromMenu(templateContextMenu.item);
              setTemplateContextMenu(null);
            }}
            className="group relative w-full px-3 py-2 text-left text-sm text-slate-700 transition-all duration-200 hover:scale-[1.02] hover:bg-slate-100 active:scale-[0.99]"
          >
            <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-indigo-300" />
            Modifier
          </button>
          <button
            type="button"
            onClick={() => {
              void renameTemplate(templateContextMenu.item);
              setTemplateContextMenu(null);
            }}
            className="group relative w-full px-3 py-2 text-left text-sm text-blue-700 transition-all duration-200 hover:scale-[1.02] hover:bg-blue-50 active:scale-[0.99]"
          >
            <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-blue-300" />
            Renommer
          </button>
          <button
            type="button"
            onClick={() => {
              void deleteTemplate(templateContextMenu.item);
              setTemplateContextMenu(null);
            }}
            className="group relative w-full px-3 py-2 text-left text-sm text-rose-700 transition-all duration-200 hover:scale-[1.02] hover:bg-rose-50 active:scale-[0.99]"
          >
            <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-rose-300" />
            Supprimer
          </button>
        </div>
      )}
      <CotationPreviewModal
        isOpen={previewOpen}
        mode="edit"
        isEditMode={templatePreviewEditMode}
        row={previewRow}
        clientAddress="XXXXXXXXXX"
        pocOptions={[]}
        selectedPocId={null}
        noteSections={templateNoteSections}
        onOpenAddNotesModal={() => setShowAddNotesModal(true)}
        showAddNotesModal={showAddNotesModal}
        onCloseAddNotesModal={() => {
          setShowAddNotesModal(false);
          setSelectedNoteKeys([]);
        }}
        availableNotesByType={templateAvailableNotesByType}
        selectedNoteKeys={selectedNoteKeys}
        onToggleNoteSelection={(key) =>
          setSelectedNoteKeys((prev) =>
            prev.includes(key) ? prev.filter((value) => value !== key) : [...prev, key]
          )
        }
        onSetTypeNoteSelection={(typeName, checked) => {
          const typeKeys = (templateAvailableNotesByType[typeName] || []).map((note) => `${typeName}:::${note}`);
          setSelectedNoteKeys((prev) => (checked ? Array.from(new Set([...prev, ...typeKeys])) : prev.filter((key) => !typeKeys.includes(key))));
        }}
        onConfirmAddNotes={() => {
          const grouped: Record<string, string[]> = {};
          selectedNoteKeys.forEach((key) => {
            const [typeName, note] = key.split(':::');
            if (!typeName || !note) return;
            if (!grouped[typeName]) grouped[typeName] = [];
            if (!grouped[typeName].includes(note)) grouped[typeName].push(note);
          });
          setTemplateNoteSections((prev) => {
            const map = new Map(prev.map((s) => [s.type, [...s.notes]]));
            Object.entries(grouped).forEach(([type, notes]) => {
              const current = map.get(type) || [];
              map.set(type, Array.from(new Set([...current, ...notes])));
            });
            return Array.from(map.entries()).map(([type, notes]) => ({ type, notes }));
          });
          setShowAddNotesModal(false);
          setSelectedNoteKeys([]);
        }}
        onRefreshNoteType={(_typeName) =>
          void loadTemplateHeadersAndNotes()
        }
        getPreparedByLabel={(value) => String(value || '')}
        onClose={() => {
          setPreviewOpen(false);
          setTemplatePreviewEditMode(true);
          setShowInfoEditForm(false);
        }}
        onEditInformation={() => {
          if (templateMode) {
            setTemplatePreviewEditMode(true);
            return;
          }
          void loadPocOptionsForClient(parseClientName(previewRow?.client));
          setShowInfoEditForm(true);
        }}
        onActivateEdit={() => setTemplatePreviewEditMode(true)}
        onSelectPoc={() => null}
        canUpdateCotation={canEditTemplate}
        canSubmitCotation={false}
        showPrimaryCotationActions={false}
        showWonAction={false}
        showRejectAction={false}
        canDuplicateCotation={canDuplicateTemplate}
        onSaveCotation={canSaveTemplate ? (() => void saveCurrentPreview()) : undefined}
        savingCotation={savingTemplate}
        quotationDetails={templateQuotationDetails}
        loadingQuotationDetails={false}
        cargoHeaders={templateCargoHeaders}
        onChangeCargoHeaderValue={(index, value) =>
          setTemplateCargoHeaders((prev) =>
            applyCifCalculation(prev.map((item, i) => (i === index ? { ...item, value } : item)))
          )
        }
        onRefreshCargoHeaders={() =>
          void loadTemplateHeadersAndNotes()
        }
        onOpenCbmCalculator={() => setShowCbmModal(true)}
        onChangeQuotationDetailValue={(index, field, value) =>
          setTemplateQuotationDetails((prev) =>
            prev.map((item, i) => {
              if (i !== index) return item;
              if (field === 'unit') {
                return recomputeLine({ ...item, unit: value });
              }
              const parsed = Number(String(value).replace(',', '.'));
              return recomputeLine({ ...item, [field]: Number.isFinite(parsed) ? parsed : 0 });
            })
          )
        }
        onToggleQuotationDetailVat={(index) =>
          setTemplateQuotationDetails((prev) =>
            prev.map((item, i) => (i === index ? recomputeLine({ ...item, hasVat: !item.hasVat }) : item))
          )
        }
        onRemoveQuotationDetailLine={(index) =>
          setTemplateQuotationDetails((prev) => prev.filter((_, i) => i !== index))
        }
        onRemoveAllQuotationDetails={() => setTemplateQuotationDetails([])}
        onOpenAddLibellesModal={() => setShowAddLibellesModal(true)}
        showAddLibellesModal={showAddLibellesModal}
        onCloseAddLibellesModal={() => {
          setShowAddLibellesModal(false);
          setAddLibelleSelectedIds([]);
        }}
        addLibelleOptions={addLibelleOptions}
        addLibelleSelectedIds={addLibelleSelectedIds}
        onToggleAddLibelleSelection={(id) =>
          setAddLibelleSelectedIds((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]))
        }
        onConfirmAddLibelles={(selectedRows) => {
          setTemplateQuotationDetails((prev) => {
            const existingKeys = new Set(prev.map((row) => `${row.id}-${row.designation}-${row.category}`));
            const additions = selectedRows.filter((row) => !existingKeys.has(`${row.id}-${row.designation}-${row.category}`));
            return [...prev, ...additions].map((line) => recomputeLine(line));
          });
          setShowAddLibellesModal(false);
          setAddLibelleSelectedIds([]);
        }}
        templateMode={templateMode}
        terminalValues={templateTerminalValues}
        terminalOptions={templateTerminalOptions}
        onDuplicateCotation={canDuplicateTemplate ? (() => void duplicateCurrentTemplate()) : undefined}
        duplicatingCotation={duplicatingTemplate}
        templateReadOnly={templateReadOnly}
        onTemplateCodeChange={(nextCode) =>
          setPreviewRow((prev: any) => (prev ? { ...prev, code: nextCode } : prev))
        }
        onEnableTemplateEdit={canEditTemplate ? (() => {
          setTemplateReadOnly(false);
          setTemplatePreviewEditMode(true);
        }) : undefined}
      />
      <CbmCalculationModal
        isOpen={showCbmModal}
        rows={cbmRows}
        onClose={() => setShowCbmModal(false)}
        onApply={applySimpleCbmToHeaders}
        setRows={setCbmRows}
      />
      <CotationInfoFormModal
        isOpen={showInfoEditForm}
        previewRow={previewRow}
        regions={regions}
        services={services}
        transportModes={TRANSPORT_MODES}
        clientOptions={clientOptions}
        natureCategoryOptions={natureCategoryOptions}
        agentOptionsByRegion={agentOptionsByRegion}
        infoPocOptions={infoPocOptions}
        selectedInfoPocId={selectedInfoPocId}
        pendingInfoFiles={pendingInfoFiles}
        onClose={() => setShowInfoEditForm(false)}
        onSave={() => {
          setTemplatePreviewEditMode(true);
        }}
        setPreviewRow={setPreviewRow}
        setSelectedInfoPocId={setSelectedInfoPocId}
        setPendingInfoFiles={setPendingInfoFiles}
        loadPocOptionsForClient={loadPocOptionsForClient}
        parseClientName={parseClientName}
        toDateTimeLocalValue={toDateTimeLocalValue}
        parseStoredFiles={parseStoredFiles}
      />
    </div>
  );
}
