import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Eye, FileText, FileX, Loader2, Paperclip, Pencil, Plus, RefreshCw, Wallet, X } from 'lucide-react';
import CotationPreviewModal from './CotationPreviewModal';
import GrilleFacturationModal from './GrilleFacturationModal';
import DossierChecklistPanel, { documentationProgressPercent, parseDocumentationArray } from './DossierChecklistPanel';
import { DossierTabBar, DossierTabButton } from './DossierTabs';
import SuiviDouanePanel from './SuiviDouanePanel';
import { getSuiviDouaneOverallProgress } from '../data/suiviDouaneFields';
import Swal from 'sweetalert2';
import { supabase } from '../services/supabase';

function dossierPreviewCotationPreparedByLabel(value?: string) {
  return String(value || '-');
}

function dossierPreviewSelectPocNoop(_id: number | null) {
  /* preview dossier : lecture seule */
}

export type DossierPreviewRow = {
  id: number;
  code?: string | null;
  reference_source?: string | null;
  client?: string | null;
  service_vendu?: string | null;
  debours?: unknown;
  prestations?: unknown;
  created_at?: string | null;
  hasfile?: unknown;
  documentation?: string | null;
  [key: string]: unknown;
};

const parseStoredFilePaths = (value: unknown): string[] => {
  if (!value) return [];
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

const formatDateFr = (value: unknown) => {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('fr-FR');
};

/** dd/mm/yyyy (locale fr-FR) pour champs date / ISO. */
function formatDdMmYyyy(value: unknown): string {
  if (value == null || value === '') return '—';
  const raw = String(value).trim();
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('fr-FR');
}

function looksIsoDateString(s: string) {
  return /^\d{4}-\d{2}-\d{2}(T|\s|$)/.test(s.trim());
}

const DATE_KEY_HINT = /date|deadline|valid|created|updated|limite|échéance|echéance|heure/i;

function tryParseFlatObject(val: unknown): Record<string, unknown> | null {
  if (val != null && typeof val === 'object' && !Array.isArray(val)) return val as Record<string, unknown>;
  const s = String(val ?? '').trim();
  if (!s || (!s.startsWith('{') && !s.startsWith('['))) return null;
  try {
    const p = JSON.parse(s);
    if (p && typeof p === 'object' && !Array.isArray(p)) return p as Record<string, unknown>;
  } catch {
    return null;
  }
  return null;
}

function parseClientForDisplay(raw: unknown): { name: string; pocLines: Array<{ label: string; value: string }> } {
  const obj = tryParseFlatObject(raw);
  if (obj) {
    const name = String(obj.client_name ?? obj.Client ?? '').trim() || '—';
    const pocLines: Array<{ label: string; value: string }> = [];
    const pocName = String(obj.poc_name ?? '').trim();
    const pocEmail = String(obj.poc_email ?? '').trim();
    const pocPhone = String(obj.poc_phone ?? obj.contact ?? '').trim();
    if (pocName) pocLines.push({ label: 'POC', value: pocName });
    if (pocEmail) pocLines.push({ label: 'Email', value: pocEmail });
    if (pocPhone) pocLines.push({ label: 'Contact', value: pocPhone });
    return { name, pocLines };
  }
  const s = String(raw ?? '').trim();
  return { name: s || '—', pocLines: [] };
}

const fmtMoney = (value: number) =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtPct = (value: number) =>
  `${value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

type CargoHeaderEntry = {
  designation_fr: string;
  designation_en?: string;
  type_du_champs?: string;
  option?: string;
  value?: string;
};

type ParsedCbmRow = {
  length: number;
  width: number;
  height: number;
  colis: number;
  poidsBrut: number;
  containerSize: string;
  containerType: string;
};

type ParsedCbmComputation = {
  uom: string;
  rows: ParsedCbmRow[];
  totals: {
    volume: number;
    poidsBrut: number;
    poidsNet: number;
    conteneur20: number;
    conteneur40: number;
    totalConteneurs: number;
  } | null;
};

function normCbmKey(value?: string) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function toMetersForCbm(value: number, uomRaw: string): number {
  const uom = normCbmKey(uomRaw);
  if (uom.includes('mm')) return value / 1000;
  if (uom.includes('cm')) return value / 100;
  if (uom.includes('dm')) return value / 10;
  if (uom.includes('ft') || uom.includes('feet') || uom.includes('pied')) return value * 0.3048;
  if (uom.includes('in') || uom.includes('inch') || uom.includes('pouce')) return value * 0.0254;
  return value;
}

function computeRowCbmM3(row: ParsedCbmRow, uom: string): number {
  const l = toMetersForCbm(row.length, uom);
  const w = toMetersForCbm(row.width, uom);
  const h = toMetersForCbm(row.height, uom);
  if (!Number.isFinite(l) || !Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(row.colis)) return 0;
  return l * w * h * row.colis;
}

function formatCbmCell(n: number) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 4 });
}

function typeEmballageLabel(row: ParsedCbmRow, isMaritime: boolean): string {
  const parts: string[] = [];
  if (isMaritime && row.containerSize) parts.push(`${row.containerSize}'`);
  const t = String(row.containerType || '').trim();
  if (t) parts.push(t);
  const s = parts.join(' ').trim();
  return s || '—';
}

function parseCalculCbmFromCotation(raw: unknown): ParsedCbmComputation | null {
  if (raw == null || raw === '') return null;
  try {
    const p = typeof raw === 'string' ? JSON.parse(String(raw)) : raw;
    if (!p || typeof p !== 'object') return null;
    const uom = String((p as Record<string, unknown>).uom || 'cm');
    const raws = (p as Record<string, unknown>).rows;
    if (!Array.isArray(raws)) return null;
    const rows: ParsedCbmRow[] = raws
      .map((item) => {
        const o = item as Record<string, unknown>;
        const L = Number(o.length ?? o.l ?? NaN);
        const W = Number(o.width ?? o.w ?? NaN);
        const H = Number(o.height ?? o.h ?? NaN);
        const colis = Number(o.colis ?? 1);
        const poidsBrut = Number(o.poidsBrut ?? 0);
        const containerSize = String(o.containerSize ?? '');
        const containerType = String(o.containerType ?? '');
        return { length: L, width: W, height: H, colis, poidsBrut, containerSize, containerType };
      })
      .filter((r) => Number.isFinite(r.length) && Number.isFinite(r.width) && Number.isFinite(r.height) && r.colis > 0);
    if (rows.length === 0) return null;
    const totalsRaw = (p as Record<string, unknown>).totals;
    let totals: ParsedCbmComputation['totals'] = null;
    if (totalsRaw && typeof totalsRaw === 'object') {
      const t = totalsRaw as Record<string, unknown>;
      totals = {
        volume: Number(t.volume) || 0,
        poidsBrut: Number(t.poidsBrut) || 0,
        poidsNet: Number(t.poidsNet) || 0,
        conteneur20: Number(t.conteneur20) || 0,
        conteneur40: Number(t.conteneur40) || 0,
        totalConteneurs: Number(t.totalConteneurs) || 0,
      };
    }
    return { uom, rows, totals };
  } catch {
    return null;
  }
}

function allSame(values: number[]) {
  if (values.length === 0) return null;
  const [a] = values;
  return values.every((v) => v === a) ? a : null;
}

/** Tableau lecture seule — rendu aligné maquette CBM */
function CargoCbmReadOnlyTable({
  computation,
  isMaritime,
}: {
  computation: ParsedCbmComputation;
  isMaritime: boolean;
}) {
  const { uom, rows, totals } = computation;
  const sumColis = rows.reduce((a, r) => a + r.colis, 0);
  const sumCbm = rows.reduce((a, r) => a + computeRowCbmM3(r, uom), 0);
  const sumPoids = rows.reduce((a, r) => a + (Number.isFinite(r.poidsBrut) ? r.poidsBrut : 0), 0);
  const volDisplay = totals != null && Number.isFinite(totals.volume) ? totals.volume : sumCbm;
  const poidsDisplay = totals != null && Number.isFinite(totals.poidsBrut) ? totals.poidsBrut : sumPoids;
  const sameL = allSame(rows.map((r) => r.length));
  const sameW = allSame(rows.map((r) => r.width));
  const sameH = allSame(rows.map((r) => r.height));
  const typeLabels = rows.map((r) => typeEmballageLabel(r, isMaritime));
  const sameType = typeLabels.every((t) => t === typeLabels[0]) ? typeLabels[0] : '—';
  const totalCbmFormatted =
    Number.isFinite(volDisplay) && volDisplay > 0
      ? volDisplay.toLocaleString('fr-FR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
      : '—';

  const thClass =
    'px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500 bg-slate-50/90 border-b border-slate-200';
  const tdDataClass = 'px-4 py-3 tabular-nums text-sm text-slate-900 border-b border-slate-100';
  const pillType =
    'inline-flex rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-950';

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr>
            <th className={thClass}>LONGUEUR</th>
            <th className={thClass}>LARGEUR</th>
            <th className={thClass}>HAUTEUR</th>
            <th className={thClass}>NBRCOLIS</th>
            <th className={thClass}>POIDS</th>
            <th className={thClass}>TYPEEMBALLAGE</th>
            <th className={thClass}>CBM</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={`cbm-display-${idx}`} className="bg-white">
              <td className={tdDataClass}>{formatCbmCell(row.length)}</td>
              <td className={tdDataClass}>{formatCbmCell(row.width)}</td>
              <td className={tdDataClass}>{formatCbmCell(row.height)}</td>
              <td className={tdDataClass}>{row.colis}</td>
              <td className={tdDataClass}>
                {Number.isFinite(row.poidsBrut) ? `${formatCbmCell(row.poidsBrut)} kg` : '—'}
              </td>
              <td className={`${tdDataClass} align-middle`}>
                <span className={pillType}>{typeEmballageLabel(row, isMaritime)}</span>
              </td>
              <td className={`${tdDataClass} font-medium`}>{formatCbmCell(computeRowCbmM3(row, uom))}</td>
            </tr>
          ))}
          <tr className="bg-slate-100/95">
            <td colSpan={7} className="border-y border-slate-200 px-4 py-2 text-center text-xs italic text-slate-600">
              Totaux
            </td>
          </tr>
          <tr className="bg-slate-50/90">
            <td className="border-b border-slate-100 px-4 py-3 text-sm font-semibold tabular-nums text-violet-700">
              {sameL != null ? formatCbmCell(sameL) : '—'}
            </td>
            <td className="border-b border-slate-100 px-4 py-3 text-sm font-semibold tabular-nums text-violet-700">
              {sameW != null ? formatCbmCell(sameW) : '—'}
            </td>
            <td className="border-b border-slate-100 px-4 py-3 text-sm font-semibold tabular-nums text-violet-700">
              {sameH != null ? formatCbmCell(sameH) : '—'}
            </td>
            <td className="border-b border-slate-100 px-4 py-3 text-sm font-semibold tabular-nums text-amber-600">
              {sumColis}
            </td>
            <td className="border-b border-slate-100 px-4 py-3 text-sm font-semibold tabular-nums text-red-600">
              {formatCbmCell(poidsDisplay)} kg
            </td>
            <td className="border-b border-slate-100 px-4 py-3 text-sm font-normal text-slate-900">{sameType}</td>
            <td className="border-b border-slate-100 px-4 py-3 text-sm font-semibold tabular-nums text-emerald-700">
              {totalCbmFormatted}
            </td>
          </tr>
        </tbody>
      </table>
      <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-2.5 text-[11px] text-slate-500">
        <span>
          {rows.length} élément{rows.length === 1 ? '' : 's'} • 7 propriétés
        </span>
        <span>Tableau</span>
      </div>
    </div>
  );
}

/** Parse le JSON `headers` cotation (cargo) en lignes affichables. */
function parseCargoHeaders(raw: unknown): CargoHeaderEntry[] {
  if (raw == null || raw === '') return [];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item: Record<string, unknown>) => ({
        designation_fr: String(item?.designation_fr || item?.designation_en || '').trim(),
        designation_en: item?.designation_en ? String(item.designation_en).trim() : '',
        type_du_champs: item?.type_du_champs ? String(item.type_du_champs).trim() : '',
        option: item?.option ? String(item.option).trim() : '',
        value: item?.value != null && item?.value !== '' ? String(item.value) : '',
      }))
      .filter((item) => item.designation_fr);
  } catch {
    return [];
  }
}

function getCotationMontants(debours: unknown, prestations: unknown) {
  const lines = [...parseFinancialLines(debours), ...parseFinancialLines(prestations)];
  const vente = lines.reduce((s, item) => s + Number(item.ttc ?? item.totalHt ?? 0), 0);
  const achat = lines.reduce((s, item) => s + Number(item.buy ?? 0) + Number(item.vatBuy ?? 0), 0);
  const marge = vente - achat;
  const margePct = vente > 0 ? (marge / vente) * 100 : 0;
  return { vente, achat, marge, margePct };
}

/** Affichage lisible : JSON indenté si chaîne/objet JSON. */
function formatCellValueForDisplay(raw: unknown): string {
  if (raw == null) return '—';
  if (typeof raw === 'object') {
    try {
      return JSON.stringify(raw, null, 2);
    } catch {
      return String(raw);
    }
  }
  const s = String(raw).trim();
  if (!s) return '—';
  if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
    try {
      return JSON.stringify(JSON.parse(s), null, 2);
    } catch {
      return s;
    }
  }
  return s;
}

function isMultilineCell(text: string) {
  return text.includes('\n') || (text.length > 160 && (text.startsWith('{') || text.startsWith('[')));
}

function formatNoteField(raw: unknown): string {
  if (raw != null && typeof raw === 'object') {
    return formatCellValueForDisplay(raw);
  }
  const rawStr = String(raw ?? '').trim();
  if (!rawStr) return '—';
  try {
    const p = JSON.parse(rawStr);
    if (Array.isArray(p)) {
      const lines = p
        .map((section: Record<string, unknown>) => {
          const t = String(section?.type ?? section?.label ?? '').trim();
          const notesRaw = section?.notes;
          const notes = Array.isArray(notesRaw)
            ? notesRaw.map((n: unknown) => String(n ?? '').trim()).filter(Boolean)
            : [String(notesRaw ?? '').trim()].filter(Boolean);
          if (!notes.length) return '';
          return t ? `${t} : ${notes.join(' · ')}` : notes.join(' · ');
        })
        .filter(Boolean);
      if (lines.length) return lines.join('\n');
    }
  } catch {
    /* fallback */
  }
  return formatCellValueForDisplay(raw);
}

/** Valeur affichée meta cotation : dates en dd/mm/yyyy, JSON aplati pour lecture. */
function formatScalarMeta(key: string, val: unknown): string {
  if (val == null) return '—';
  const strVal = String(val).trim();
  if (DATE_KEY_HINT.test(key) || looksIsoDateString(strVal)) {
    const d = new Date(strVal);
    if (!Number.isNaN(d.getTime())) return formatDdMmYyyy(strVal);
  }
  return formatCellValueForDisplay(val);
}

function expandCotationMetaEntry(baseKey: string, val: unknown): Array<{ rowKey: string; value: string; multiline: boolean }> {
  const inner = tryParseFlatObject(val);
  if (inner && Object.keys(inner).length > 0) {
    return Object.entries(inner).map(([sk, sv]) => {
      const text = formatScalarMeta(sk, sv);
      return {
        rowKey: `${baseKey} · ${sk}`,
        value: text,
        multiline: isMultilineCell(formatCellValueForDisplay(sv)),
      };
    });
  }
  const text = formatScalarMeta(baseKey, val);
  return [{ rowKey: baseKey, value: text, multiline: isMultilineCell(text) }];
}

const formatDateTimeFr = (value: unknown) => {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  const hh = String(parsed.getHours()).padStart(2, '0');
  const min = String(parsed.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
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
    /* legacy */
  }
  const key = raw.toLowerCase();
  if (key) return { nom: '', email: key, validated_at: null };
  return null;
};

const validationFooterLabel = (rec: ValidationRecord | null, nameByEmail: Record<string, string>) => {
  if (!rec) return '—';
  const emailKey = rec.email.trim().toLowerCase();
  const displayName = rec.nom.trim() || (emailKey ? nameByEmail[emailKey] : '') || '—';
  const dt = rec.validated_at ? formatDateTimeFr(rec.validated_at) : '';
  return [displayName, dt].filter(Boolean).join(' · ') || '—';
};

/** Clés entièrement masquées dans le bloc cotation (aperçu). */
const SKIP_COTATION_TOP_KEYS = new Set([
  'updated_at',
  'calculcbm',
  'calculCbm',
  'deadline',
  'instruction_facturation',
  'validation_operation',
]);

const DISPLAY_LABEL_MAP: Record<string, string> = {
  created_at: 'Date de création',
};

function parseValidityDays(raw: unknown): number | null {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.round(raw);
  const s = String(raw).trim();
  const m = s.match(/\d+/);
  if (!m) return null;
  const n = parseInt(m[0], 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Affiche la durée de validité (champ) et les jours restants à partir de la date de la 2e validation (validation opération). */
function buildValidityDisplay(row: Record<string, unknown>): string {
  const validityDays = parseValidityDays(row['validité'] ?? row['validite']);
  const opRec = parseValidationRecord(row['validation_operation']);
  const anchorRaw = opRec?.validated_at;
  const anchor = anchorRaw ? new Date(String(anchorRaw)) : null;
  const daysLabel = validityDays != null ? `${validityDays} jour(s)` : '—';

  if (!anchor || Number.isNaN(anchor.getTime())) {
    return `${daysLabel} · échéance : — (2e validation opération manquante)`;
  }

  if (!validityDays || validityDays <= 0) {
    return `${daysLabel} · depuis 2e validation le ${formatDdMmYyyy(anchorRaw)} · renseigner la validité (jours) pour le décompte`;
  }

  const end = new Date(anchor);
  end.setDate(end.getDate() + validityDays);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endDay = new Date(end);
  endDay.setHours(0, 0, 0, 0);
  const remaining = Math.ceil((endDay.getTime() - today.getTime()) / 86400000);
  return `${daysLabel} · fin le ${endDay.toLocaleDateString('fr-FR')} · ${remaining} jour(s) restant(s) · depuis 2e validation le ${formatDdMmYyyy(anchorRaw)}`;
}

function resolveManagerDisplay(raw: unknown, nameByEmail: Record<string, string>): string {
  const s = String(raw ?? '').trim();
  if (!s) return '—';
  if (s.includes('@')) {
    const key = s.toLowerCase();
    return nameByEmail[key] || s.split('@')[0].replace(/[._-]+/g, ' ').trim() || '—';
  }
  return s;
}

function displayRowLabel(rowKey: string): string {
  const idx = rowKey.indexOf(' · ');
  if (idx === -1) {
    return DISPLAY_LABEL_MAP[rowKey] ?? toLabel(rowKey);
  }
  const base = rowKey.slice(0, idx);
  const sub = rowKey.slice(idx + 3);
  const baseLab = DISPLAY_LABEL_MAP[base] ?? toLabel(base);
  return `${baseLab} · ${toLabel(sub)}`;
}

const EXCLUDED_COTATION_META = new Set([
  'headers',
  'debours',
  'prestations',
  'hasfile',
  'id',
  'note',
  'rejet',
  'Rejet',
]);

const META_KEY_ORDER = [
  'code',
  'client_name',
  'Client',
  'Region',
  'region',
  'service_vendu',
  'Service',
  'mouvement',
  'statut',
  'devise',
  'validité',
  'created_at',
];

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

const getFinancialTotals = (row: DossierPreviewRow | null) => {
  if (!row) return { totalDeboursAchat: 0, totalAFacturer: 0, marge: 0 };
  const lines = [...parseFinancialLines(row.debours), ...parseFinancialLines(row.prestations)];
  const totalDeboursAchat = lines.reduce((sum, item) => sum + Number(item.buy || 0) + Number(item.vatBuy || 0), 0);
  const totalAFacturer = lines.reduce((sum, item) => sum + Number(item.ttc || item.totalHt || 0), 0);
  const marge = totalAFacturer - totalDeboursAchat;
  return { totalDeboursAchat, totalAFacturer, marge };
};

const toLabel = (key: string) =>
  key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const TAB_IDS = [
  'overview',
  'cargo',
  'checklist',
  'douane',
  'debours',
  'livraison',
  'cloture',
  'facturation',
] as const;

type TabId = (typeof TAB_IDS)[number];

const TAB_LABELS: Record<TabId, string> = {
  overview: 'Overview',
  cargo: 'Détails cargo',
  checklist: 'Checklist',
  douane: 'Douane',
  debours: 'Débours',
  livraison: 'Livraison',
  cloture: 'Clôture',
  facturation: 'Facturation',
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  dossierRow: DossierPreviewRow | null;
  onRefresh?: () => void | Promise<void>;
};

export default function DossierPreviewModal({ isOpen, onClose, dossierRow, onRefresh }: Props) {
  const [collapseCotation, setCollapseCotation] = useState(true);
  const [collapseFicheFinanciere, setCollapseFicheFinanciere] = useState(true);
  const [collapseDocumentsBloc, setCollapseDocumentsBloc] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [cotationRow, setCotationRow] = useState<Record<string, unknown> | null>(null);
  const [cotationLoading, setCotationLoading] = useState(false);
  const [liveDossier, setLiveDossier] = useState<DossierPreviewRow | null>(null);
  const [liveFf, setLiveFf] = useState<DossierPreviewRow | null>(null);
  const [hydrating, setHydrating] = useState(false);
  const [cotationFullPreviewOpen, setCotationFullPreviewOpen] = useState(false);
  const [cotationDocPreview, setCotationDocPreview] = useState<{
    name: string;
    url?: string;
    status: 'loading' | 'ready' | 'not_found' | 'error';
  } | null>(null);
  const [agentNameByEmail, setAgentNameByEmail] = useState<Record<string, string>>({});
  const [ffGrilleOpen, setFfGrilleOpen] = useState(false);

  const displayDossier = liveDossier ?? dossierRow;
  const effectiveFf = liveFf;

  const cotationCode = String(displayDossier?.['Numéro cotation'] || '').trim();

  const hydrate = useCallback(async () => {
    if (!dossierRow) return;
    const dossierId = Number(dossierRow.ID ?? dossierRow.id);
    if (!Number.isFinite(dossierId)) return;
    setHydrating(true);
    setCotationLoading(true);
    try {
      const { data: rawDossier, error: dErr } = await supabase.from('dossier').select('*').eq('ID', dossierId).maybeSingle();
      if (dErr || !rawDossier) {
        setLiveDossier(null);
        setLiveFf(null);
        setCotationRow(null);
        return;
      }
      const r = rawDossier as Record<string, unknown>;
      const merged: DossierPreviewRow = {
        ...dossierRow,
        ...r,
        id: dossierId,
        code: String(r['Numero dossier'] ?? dossierRow.code ?? ''),
        reference_source: String(r['Numéro de grille'] ?? dossierRow.reference_source ?? ''),
      };
      setLiveDossier(merged);
      const grid = String(r['Numéro de grille'] || '').trim();
      const cotRef = String(r['Numéro cotation'] || '').trim();
      let ffData: DossierPreviewRow | null = null;
      if (grid) {
        const { data: ff } = await supabase.from('fiche financière').select('*').eq('code', grid).maybeSingle();
        if (ff) ffData = ff as DossierPreviewRow;
      }
      if (!ffData && cotRef) {
        const { data: ff } = await supabase.from('fiche financière').select('*').eq('reference_source', cotRef).maybeSingle();
        if (ff) ffData = ff as DossierPreviewRow;
      }
      setLiveFf(ffData);
      if (cotRef) {
        const { data: cot, error: cErr } = await supabase.from('cotation').select('*').eq('code', cotRef).maybeSingle();
        setCotationRow(!cErr && cot ? (cot as Record<string, unknown>) : null);
      } else {
        setCotationRow(null);
      }
    } finally {
      setCotationLoading(false);
      setHydrating(false);
    }
  }, [dossierRow]);

  const dossierPk = dossierRow ? Number(dossierRow.ID ?? dossierRow.id) : NaN;

  useEffect(() => {
    if (!isOpen || !dossierRow || !Number.isFinite(dossierPk)) {
      setLiveDossier(null);
      setLiveFf(null);
      setCotationRow(null);
      return;
    }
    void hydrate();
  }, [isOpen, dossierPk, hydrate]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.from('AGENTS').select('email, Nom');
      if (cancelled) return;
      const map: Record<string, string> = {};
      for (const row of (data || []) as Array<Record<string, unknown>>) {
        const email = String(row.email || '').trim().toLowerCase();
        const name = String(row.Nom || '').trim();
        if (email && name) map[email] = name;
      }
      setAgentNameByEmail(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && Number.isFinite(dossierPk)) setActiveTab('overview');
  }, [dossierPk, isOpen]);

  const totals = useMemo(() => getFinancialTotals(effectiveFf), [effectiveFf]);

  const ffDeboursLines = useMemo(() => parseFinancialLines(effectiveFf?.debours), [effectiveFf?.debours]);
  const ffPrestationsLines = useMemo(() => parseFinancialLines(effectiveFf?.prestations), [effectiveFf?.prestations]);

  const documentPaths = useMemo(() => {
    const dossierFiles = parseStoredFilePaths(displayDossier?.hasfile);
    const cotFiles = parseStoredFilePaths(cotationRow?.hasfile);
    const ffFiles = parseStoredFilePaths(effectiveFf?.hasfile);
    return Array.from(new Set([...dossierFiles, ...cotFiles, ...ffFiles]));
  }, [displayDossier?.hasfile, cotationRow, effectiveFf?.hasfile]);

  const checklistProgress = useMemo(() => {
    const raw =
      displayDossier?.documentation ??
      (displayDossier as Record<string, unknown> | undefined)?.['documentation'];
    return documentationProgressPercent(parseDocumentationArray(raw));
  }, [displayDossier]);

  const suiviDouaneProgress = useMemo(() => {
    const raw =
      displayDossier?.suivi_douane ?? (displayDossier as Record<string, unknown> | undefined)?.suivi_douane;
    return getSuiviDouaneOverallProgress(raw);
  }, [displayDossier]);

  const cargoCbmComputation = useMemo(() => {
    if (!cotationRow) return null;
    const cr = cotationRow as Record<string, unknown>;
    const raw = cr.calculcbm ?? cr.calculCbm;
    return parseCalculCbmFromCotation(raw);
  }, [cotationRow]);

  const cargoIsMaritime = useMemo(() => {
    const m = String(
      cotationRow?.['mode de transport'] ??
        cotationRow?.mode_transport ??
        displayDossier?.['Mode de transport'] ??
        (displayDossier as Record<string, unknown>)?.mode_transport ??
        ''
    ).trim();
    return normCbmKey(m).includes('maritime');
  }, [cotationRow, displayDossier]);

  const cargoHeaderRows = useMemo(
    () => (cotationRow ? parseCargoHeaders(cotationRow.headers) : []),
    [cotationRow]
  );

  const cotationMontants = useMemo(() => {
    if (!cotationRow) return null;
    return getCotationMontants(cotationRow.debours, cotationRow.prestations);
  }, [cotationRow]);

  const cotationClientDisplay = useMemo(() => {
    if (!cotationRow) return null;
    const raw = cotationRow.client ?? cotationRow.Client;
    if (raw == null || raw === '') return null;
    return parseClientForDisplay(raw);
  }, [cotationRow]);

  const cotationGeneralRows = useMemo(() => {
    if (!cotationRow) return [] as Array<{ rowKey: string; value: string; multiline: boolean }>;
    const rows: Array<{ rowKey: string; value: string; multiline: boolean }> = [];
    const hasClientJson = cotationRow.client != null || cotationRow.Client != null;
    for (const [key, val] of Object.entries(cotationRow)) {
      if (EXCLUDED_COTATION_META.has(key)) continue;
      if (key === 'client' || key === 'Client') continue;
      if (hasClientJson && key === 'client_name') continue;
      if (key === 'validité' || key === 'validite') continue;
      if (SKIP_COTATION_TOP_KEYS.has(key)) continue;

      if (key.startsWith('validation_')) {
        rows.push({
          rowKey: key,
          value: validationFooterLabel(parseValidationRecord(val), agentNameByEmail),
          multiline: false,
        });
        continue;
      }
      if (key === 'gestionnaire_cotation' || key === 'gestionnaire' || key === 'gestionnaire_dossier') {
        rows.push({
          rowKey: key,
          value: resolveManagerDisplay(val, agentNameByEmail),
          multiline: false,
        });
        continue;
      }
      rows.push(...expandCotationMetaEntry(key, val));
    }

    rows.push({
      rowKey: 'validité',
      value: buildValidityDisplay(cotationRow),
      multiline: false,
    });

    const filtered = rows.filter((r) => {
      const base = r.rowKey.split(' · ')[0];
      if (SKIP_COTATION_TOP_KEYS.has(base)) return false;
      const sub = r.rowKey.split(' · ')[1]?.toLowerCase() ?? '';
      if (base === 'validation_dg' && sub === 'heure') return false;
      return true;
    });

    const orderIdx = (rowKey: string) => {
      const base = rowKey.split(' · ')[0] ?? rowKey;
      const i = META_KEY_ORDER.indexOf(base);
      return i >= 0 ? i : 900 + rowKey.charCodeAt(0);
    };
    filtered.sort((a, b) => orderIdx(a.rowKey) - orderIdx(b.rowKey) || a.rowKey.localeCompare(b.rowKey));
    return filtered;
  }, [cotationRow, agentNameByEmail]);

  const previewCargoHeadersForModal = useMemo(() => {
    if (!cotationRow) return [] as Array<Record<string, unknown>>;
    return parseCargoHeaders(cotationRow.headers).map((h, idx) => ({
      id: String(idx),
      designation_fr: h.designation_fr,
      designation_en: h.designation_en || '',
      type_du_champs: h.type_du_champs || '',
      option: h.option || '',
      value: h.value || '',
    }));
  }, [cotationRow]);

  const previewQuotationDetails = useMemo(() => {
    if (!cotationRow) return [];
    const unpack = (raw: unknown) => parseFinancialLines(raw);
    const lines = [...unpack(cotationRow.debours), ...unpack(cotationRow.prestations)];
    return lines
      .map((row) => ({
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
      }))
      .filter((line) => String(line.designation || '').trim().length > 0);
  }, [cotationRow]);

  const previewNoteSections = useMemo(() => {
    const raw = cotationRow?.note;
    if (raw == null) return [] as Array<{ type: string; notes: string[] }>;
    if (Array.isArray(raw)) {
      return raw
        .map((entry: unknown) => {
          if (!entry || typeof entry !== 'object') return null;
          const obj = entry as Record<string, unknown>;
          const type = String(obj.type || obj.label || '').trim();
          const notesRaw = obj.notes;
          const notes = Array.isArray(notesRaw)
            ? notesRaw.map((n: unknown) => String(n ?? '').trim()).filter(Boolean)
            : [String(notesRaw ?? '').trim()].filter(Boolean);
          if (!type || !notes.length) return null;
          return { type, notes };
        })
        .filter(Boolean) as Array<{ type: string; notes: string[] }>;
    }
    const str = String(raw).trim();
    if (!str) return [];
    try {
      const p = JSON.parse(str);
      if (Array.isArray(p)) {
        return p
          .map((entry: Record<string, unknown>) => {
            const type = String(entry?.type || entry?.label || '').trim();
            const notesRaw = entry?.notes;
            const notes = Array.isArray(notesRaw)
              ? notesRaw.map((n: unknown) => String(n ?? '').trim()).filter(Boolean)
              : [String(notesRaw ?? '').trim()].filter(Boolean);
            if (!type || !notes.length) return null;
            return { type, notes };
          })
          .filter(Boolean) as Array<{ type: string; notes: string[] }>;
      }
    } catch {
      /* texte libre */
    }
    return [{ type: 'Notes', notes: [str] }];
  }, [cotationRow]);

  const verifyDocumentUrl = async (url: string): Promise<'ok' | 'not_found' | 'error'> => {
    try {
      const res = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-511' } });
      if (res.status === 404 || res.status === 400) return 'not_found';
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('application/json')) {
        const text = await res.text();
        if (/not_found|object not found|"error"/i.test(text)) return 'not_found';
        return 'error';
      }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        if (/not_found|object not found/i.test(text)) return 'not_found';
        return 'error';
      }
      return 'ok';
    } catch {
      return 'error';
    }
  };

  const openCotationDocument = async (filePath: string) => {
    const storagePath = String(filePath || '').trim();
    if (!storagePath) return;
    const name = storagePath.split('/').pop() || storagePath;
    const bucket = 'cotation_docs_filles';
    setCotationDocPreview({ name, status: 'loading' });

    const { data: signed, error: signError } = await supabase.storage.from(bucket).createSignedUrl(storagePath, 3600);
    const url =
      !signError && signed?.signedUrl
        ? signed.signedUrl
        : supabase.storage.from(bucket).getPublicUrl(storagePath).data.publicUrl;

    const check = await verifyDocumentUrl(url);
    if (check === 'not_found') {
      setCotationDocPreview({ name, status: 'not_found' });
      return;
    }
    if (check === 'error') {
      setCotationDocPreview({ name, status: 'error' });
      return;
    }
    setCotationDocPreview({ name, url, status: 'ready' });
  };

  const ffEntries = useMemo(() => {
    if (!effectiveFf) return [] as Array<{ key: string; value: string; multiline: boolean }>;
    const skip = new Set([
      'id',
      'debours',
      'prestations',
      'hasfile',
      'validation_commercial',
      'validation_operation',
      'validation_finances',
      'validation_dg',
      'rejet',
      'Rejet',
      'updated_at',
      'calculcbm',
      'calculCbm',
      'deadline',
      'instruction_facturation',
    ]);
    const rows: Array<{ key: string; value: string; multiline: boolean }> = [];
    for (const [key, v] of Object.entries(effectiveFf)) {
      if (skip.has(key)) continue;
      const text = /gestionnaire/i.test(key)
        ? resolveManagerDisplay(v, agentNameByEmail)
        : formatScalarMeta(key, v);
      rows.push({ key, value: text, multiline: isMultilineCell(text) });
    }
    rows.sort((a, b) => a.key.localeCompare(b.key));
    return rows.slice(0, 55);
  }, [effectiveFf, agentNameByEmail]);

  const headerTitle = useMemo(() => {
    const num = String(displayDossier?.code || displayDossier?.['Numero dossier'] || '—');
    const grille = String(displayDossier?.['Numéro de grille'] || displayDossier?.reference_source || '—');
    return `Dossier ${num} — Grille ${grille}`;
  }, [displayDossier]);

  const handleRefresh = async () => {
    await hydrate();
    await onRefresh?.();
  };

  const handleAddDocuments = () => {
    void Swal.fire({
      icon: 'info',
      title: 'Ajouter des documents',
      text: 'Le rattachement des fichiers au dossier sera branché sur le stockage (bucket) et la colonne documents du dossier.',
      confirmButtonText: 'OK',
    });
  };

  useEffect(() => {
    if (!isOpen) {
      setCotationFullPreviewOpen(false);
      setCotationDocPreview(null);
      setFfGrilleOpen(false);
    }
  }, [isOpen]);

  const allPanelsCollapsed = collapseCotation && collapseFicheFinanciere && collapseDocumentsBloc;

  if (!isOpen || !dossierRow) return null;

  return (
    <>
    <div className="fixed inset-0 z-[185] flex flex-col bg-white">
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 bg-rose-950 text-white">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{headerTitle}</div>
          <div className="text-xs text-rose-100/90 truncate">
            {cotationCode ? `Cotation ${cotationCode}` : 'Sans cotation liée'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            className="rounded p-2 hover:bg-rose-900 transition-colors"
            aria-label="Actualiser"
            onClick={() => void handleRefresh()}
          >
            <RefreshCw size={18} className={hydrating ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            className="rounded p-2 hover:bg-rose-900 transition-colors"
            aria-label="Fermer"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
      </header>

      <div
        className={`shrink-0 w-full overflow-hidden bg-rose-950/50 transition-[height] duration-300 ${hydrating ? 'h-1' : 'h-0'}`}
        aria-busy={hydrating}
        aria-label={hydrating ? 'Chargement des données du dossier' : undefined}
      >
        {hydrating ? (
          <div className="h-full w-full bg-rose-950/60">
            <div className="h-full bg-rose-300/90 shadow-[0_0_10px_rgba(253,164,175,0.85)] animate-loading-progress" />
          </div>
        ) : null}
      </div>

      <div className="flex-1 flex min-h-0 relative">
        <aside
          className={`shrink-0 border-r border-slate-200 bg-slate-50 overflow-hidden transition-[width,min-width,max-width] duration-300 ease-in-out ${
            allPanelsCollapsed
              ? 'w-[52px] min-w-[52px] max-w-[52px]'
              : 'w-[30%] min-w-[280px] max-w-[420px]'
          }`}
        >
          {allPanelsCollapsed ? (
            <div className="flex flex-col items-stretch gap-1 py-3 px-1 bg-slate-100/90 min-h-[140px]">
              <button
                type="button"
                title="Informations cotation"
                aria-label="Ouvrir informations cotation"
                onClick={() => setCollapseCotation(false)}
                className="flex justify-center rounded-md p-2 text-slate-700 hover:bg-slate-200/90 transition-colors"
              >
                <FileText size={20} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                title="Fiche financière"
                aria-label="Ouvrir fiche financière"
                onClick={() => setCollapseFicheFinanciere(false)}
                className="flex justify-center rounded-md p-2 text-slate-700 hover:bg-slate-200/90 transition-colors"
              >
                <Wallet size={20} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                title="Documents"
                aria-label="Ouvrir documents"
                onClick={() => setCollapseDocumentsBloc(false)}
                className="flex justify-center rounded-md p-2 text-slate-700 hover:bg-slate-200/90 transition-colors"
              >
                <Paperclip size={20} strokeWidth={1.75} />
              </button>
            </div>
          ) : (
          <div className="p-3 space-y-3 text-xs max-h-full overflow-y-auto overflow-x-hidden">
            <Collapsible
              title="Informations cotation"
              open={!collapseCotation}
              onToggle={() => setCollapseCotation((v) => !v)}
              headerRight={
                cotationRow ? (
                  <button
                    type="button"
                    className="rounded p-1 text-slate-600 hover:bg-white hover:text-rose-900"
                    title="Voir la cotation"
                    aria-label="Voir la cotation"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCotationFullPreviewOpen(true);
                    }}
                  >
                    <Eye size={16} />
                  </button>
                ) : null
              }
            >
              {cotationLoading && <div className="text-slate-500 py-2">Chargement…</div>}
              {!cotationLoading && !cotationCode && (
                <div className="text-slate-500 py-2">Aucun numéro de cotation sur ce dossier.</div>
              )}
              {!cotationLoading && cotationCode && !cotationRow && (
                <div className="text-amber-700 py-2">Cotation introuvable ({cotationCode}).</div>
              )}
              {cotationRow && (
                <div className="space-y-3">
                  {(cotationClientDisplay || cotationGeneralRows.length > 0) && (
                    <div>
                      <div className="text-[11px] font-semibold text-slate-700 mb-1">Informations générales</div>
                      <table className="w-full border border-slate-200 rounded bg-white">
                        <tbody>
                          {cotationClientDisplay && (
                            <tr className="border-t border-slate-100 first:border-t-0">
                              <td className="px-2 py-1.5 font-bold text-slate-700 w-[38%] align-top">Client</td>
                              <td className="px-2 py-1.5 text-slate-900 align-top">
                                <div className="text-base font-semibold text-slate-900 leading-snug">{cotationClientDisplay.name}</div>
                                {cotationClientDisplay.pocLines.length > 0 && (
                                  <div className="mt-1.5 space-y-0.5 text-[10px] text-slate-600">
                                    {cotationClientDisplay.pocLines.map((pl, pi) => (
                                      <div key={`poc-${pi}-${pl.label}`}>
                                        <span className="font-medium text-slate-500">{pl.label} : </span>
                                        <span>{pl.value}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                          {cotationGeneralRows.map(({ rowKey, value, multiline }) => (
                            <tr key={rowKey} className="border-t border-slate-100 first:border-t-0">
                              <td className="px-2 py-1.5 font-bold text-slate-700 w-[38%] align-top">{displayRowLabel(rowKey)}</td>
                              <td
                                className={`px-2 py-1.5 text-slate-900 align-top max-w-0 ${
                                  multiline ? 'whitespace-pre-wrap font-mono text-[10px] break-all' : 'break-all'
                                }`}
                              >
                                {value}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {cotationMontants && (
                    <div className="rounded border border-emerald-200 bg-emerald-50/60 p-2 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-800">Montants (débours + prestations)</div>
                      <div className="grid grid-cols-1 gap-1 text-[11px]">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600">Montant vente (TTC)</span>
                          <span className="font-semibold text-emerald-900">{fmtMoney(cotationMontants.vente)} USD</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600">Montant achat</span>
                          <span className="font-semibold text-slate-900">{fmtMoney(cotationMontants.achat)} USD</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600">Marge</span>
                          <span className={`font-semibold ${cotationMontants.marge >= 0 ? 'text-blue-800' : 'text-rose-700'}`}>
                            {fmtMoney(cotationMontants.marge)} USD ({fmtPct(cotationMontants.margePct)})
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Collapsible>

            <Collapsible
              title="Fiche financière"
              open={!collapseFicheFinanciere}
              onToggle={() => setCollapseFicheFinanciere((v) => !v)}
              headerRight={
                effectiveFf ? (
                  <button
                    type="button"
                    className="rounded p-1 text-slate-600 hover:bg-white hover:text-rose-900"
                    title="Voir la fiche financière"
                    aria-label="Voir la fiche financière"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFfGrilleOpen(true);
                    }}
                  >
                    <Eye size={16} />
                  </button>
                ) : null
              }
            >
              {!effectiveFf && (
                <div className="text-slate-500 py-2">Aucune fiche financière liée (grille / cotation).</div>
              )}
              {effectiveFf && (
                <>
                  <div className="rounded border border-slate-200 bg-white p-2 mb-2 space-y-1">
                    <div className="font-semibold text-slate-800">Synthèse</div>
                    <div className="grid grid-cols-1 gap-1 text-[11px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">N° FF</span>
                        <span className="font-medium text-slate-900">{String(effectiveFf.code || '—')}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Client</span>
                        <span className="font-medium text-slate-900 truncate">{String(effectiveFf.client || '—')}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">TTC vente</span>
                        <span className="font-medium text-emerald-800">{fmtMoney(totals.totalAFacturer)} USD</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">TTC achat</span>
                        <span className="font-medium text-slate-900">{fmtMoney(totals.totalDeboursAchat)} USD</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Marge</span>
                        <span className={`font-medium ${totals.marge >= 0 ? 'text-blue-800' : 'text-rose-700'}`}>
                          {fmtMoney(totals.marge)} USD
                        </span>
                      </div>
                    </div>
                  </div>
                  <table className="w-full border border-slate-200 rounded bg-white">
                    <tbody>
                      {ffEntries.map(({ key, value, multiline }) => (
                        <tr key={key} className="border-t border-slate-100 first:border-t-0">
                          <td className="px-2 py-1.5 font-bold text-slate-700 w-[38%] align-top">{displayRowLabel(key)}</td>
                          <td
                            className={`px-2 py-1.5 text-slate-900 align-top max-w-0 ${
                              multiline ? 'whitespace-pre-wrap font-mono text-[10px] break-all' : 'break-all'
                            }`}
                          >
                            {value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </Collapsible>

            <Collapsible
              title="Documents"
              open={!collapseDocumentsBloc}
              onToggle={() => setCollapseDocumentsBloc((v) => !v)}
              headerRight={
                <button
                  type="button"
                  title="Ajouter des documents"
                  aria-label="Ajouter des documents"
                  onClick={handleAddDocuments}
                  className="rounded p-1 text-slate-600 hover:bg-white hover:text-rose-900"
                >
                  <Plus size={16} />
                </button>
              }
            >
              <div className="rounded border border-dashed border-slate-300 bg-white p-2 space-y-1">
                {documentPaths.length === 0 ? (
                  <div className="text-slate-500 text-[11px]">Aucun document.</div>
                ) : (
                  documentPaths.map((path, i) => {
                    const label = path.split('/').pop() || path;
                    return (
                      <button
                        key={`${path}-${i}`}
                        type="button"
                        title={path}
                        onClick={() => void openCotationDocument(path)}
                        className="flex w-full items-center gap-1.5 rounded px-1 py-1 text-left text-[11px] text-indigo-800 hover:bg-indigo-50 hover:underline"
                      >
                        <FileText size={14} className="shrink-0 text-red-600" aria-hidden />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </Collapsible>
          </div>
          )}
        </aside>

        <main className="flex-1 flex flex-col min-w-0 bg-white">
          <DossierTabBar className="px-3 pt-2">
            {TAB_IDS.map((id) => (
              <DossierTabButton
                key={id}
                active={activeTab === id}
                className="inline-flex items-center gap-1.5 text-xs"
                onClick={() => setActiveTab(id)}
              >
                {TAB_LABELS[id]}
                {id === 'checklist' ? (
                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-800 transition-all duration-500">
                    {checklistProgress}%
                  </span>
                ) : null}
                {id === 'douane' ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white transition-all duration-500 ${
                      suiviDouaneProgress >= 100
                        ? 'bg-green-600'
                        : suiviDouaneProgress >= 50
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                    }`}
                  >
                    {suiviDouaneProgress}%
                  </span>
                ) : null}
              </DossierTabButton>
            ))}
          </DossierTabBar>
          <div
            className={`flex-1 min-h-0 p-4 ${
              activeTab === 'douane' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'
            }`}
          >
            <MainTabContent
              activeTab={activeTab}
              displayDossier={displayDossier}
              effectiveFf={effectiveFf}
              cotationRow={cotationRow}
              cargoHeaderRows={cargoHeaderRows}
              cargoCbmComputation={cargoCbmComputation}
              cargoIsMaritime={cargoIsMaritime}
              totals={totals}
              ffDeboursLines={ffDeboursLines}
              ffPrestationsLines={ffPrestationsLines}
              onRefreshDossier={() => void hydrate()}
              onOpenCotationPreview={() => {
                if (cotationRow) setCotationFullPreviewOpen(true);
                else void Swal.fire({ icon: 'info', title: 'Cotation', text: 'Aucune cotation liée à ce dossier.' });
              }}
            />
          </div>
        </main>
      </div>
    </div>

      <GrilleFacturationModal
        isOpen={Boolean(ffGrilleOpen && effectiveFf)}
        onClose={() => setFfGrilleOpen(false)}
        overlayZClass="z-[200]"
        data={{
          code: String(effectiveFf?.code || '-'),
          type_source: String(effectiveFf?.type_source || '-'),
          reference_source: String(effectiveFf?.reference_source || '-'),
          date_fiche: effectiveFf?.created_at
            ? new Date(String(effectiveFf.created_at)).toLocaleDateString('fr-FR')
            : '-',
          po_number: String(effectiveFf?.po_number || ''),
          bureau: String(effectiveFf?.region || '-'),
          client: String(effectiveFf?.client || '-'),
          service_vendu: String(effectiveFf?.service_vendu || '-'),
          gestionnaire_dossier: String(effectiveFf?.gestionnaire_dossier || ''),
          categorie_nature: String(effectiveFf?.nature || ''),
          mouvement: String(effectiveFf?.mouvement || ''),
          devise: String(effectiveFf?.devise || 'USD'),
          nature: String(effectiveFf?.nature || ''),
          instruction_facturation: String(effectiveFf?.instruction_facturation || ''),
          debours: effectiveFf ? parseFinancialLines(effectiveFf.debours) : [],
          prestation: effectiveFf ? parseFinancialLines(effectiveFf.prestations) : [],
          totalDeboursAchat: effectiveFf ? getFinancialTotals(effectiveFf).totalDeboursAchat : 0,
          totalDeboursVente: 0,
          margeDebours: 0,
          totalPrestations: 0,
          totalTva: 0,
          margeGlobale: effectiveFf ? getFinancialTotals(effectiveFf).marge : 0,
          margePct: 0,
          totalAFacturer: effectiveFf ? getFinancialTotals(effectiveFf).totalAFacturer : 0,
        }}
      />

      <CotationPreviewModal
        isOpen={cotationFullPreviewOpen && Boolean(cotationRow)}
        mode="view"
        isEditMode={false}
        overlayZClass="z-[200]"
        embedExportPdfInIframe
        row={
          cotationRow as unknown as {
            code?: string;
            client?: string;
            Scope?: string;
            scope?: string;
          } | null
        }
        documents={parseStoredFilePaths(cotationRow?.hasfile)}
        clientAddress={String(cotationRow?.adresse || cotationRow?.address || '')}
        pocOptions={[]}
        selectedPocId={null}
        noteSections={previewNoteSections}
        cargoHeaders={previewCargoHeadersForModal as never}
        quotationDetails={previewQuotationDetails as never}
        onOpenDocumentViewer={(path) => openCotationDocument(path)}
        getPreparedByLabel={dossierPreviewCotationPreparedByLabel}
        onClose={() => setCotationFullPreviewOpen(false)}
        onSelectPoc={dossierPreviewSelectPocNoop}
        canUpdateCotation={false}
        canSubmitCotation={false}
        canDuplicateCotation={false}
        canValidateCotation={false}
        showPrimaryCotationActions={false}
        showWonAction={false}
        showRejectAction={false}
        canShowRejectHistory={false}
      />

      {cotationDocPreview && (
        <div className="fixed inset-0 z-[210] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-6xl h-[88vh] bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col shadow-xl">
            <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="text-sm font-semibold truncate">{cotationDocPreview.name}</div>
              <button
                type="button"
                onClick={() => setCotationDocPreview(null)}
                className="px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50"
              >
                Fermer
              </button>
            </div>
            {cotationDocPreview.status === 'loading' && (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                <Loader2 size={48} className="animate-spin text-slate-400" aria-hidden />
                <p className="text-sm text-slate-600">Ouverture du document…</p>
              </div>
            )}
            {cotationDocPreview.status === 'not_found' && (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                <div className="relative flex h-20 w-20 items-center justify-center">
                  <span className="absolute inset-0 animate-ping rounded-full bg-amber-200/60" aria-hidden />
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 ring-4 ring-amber-100">
                    <FileX size={36} className="text-amber-600 motion-safe:animate-pulse" aria-hidden />
                  </span>
                </div>
                <div className="max-w-md space-y-2">
                  <p className="text-base font-semibold text-slate-900">Fichier introuvable</p>
                  <p className="text-sm leading-relaxed text-slate-600">
                    Ce document n&apos;existe plus dans le stockage (supprimé ou chemin invalide). La référence est
                    peut-être encore listée dans le dossier, la cotation ou la fiche financière.
                  </p>
                </div>
              </div>
            )}
            {cotationDocPreview.status === 'error' && (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                <FileX size={40} className="text-slate-400" aria-hidden />
                <p className="text-sm text-slate-600">Impossible d&apos;ouvrir ce fichier. Réessayez plus tard.</p>
              </div>
            )}
            {cotationDocPreview.status === 'ready' && cotationDocPreview.url && (
              <iframe src={cotationDocPreview.url} title={cotationDocPreview.name} className="min-h-0 w-full flex-1" />
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Collapsible({
  title,
  open,
  onToggle,
  children,
  headerRight,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  headerRight?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold text-slate-900 bg-slate-100/90 hover:bg-slate-100"
      >
        <span className="truncate flex-1 min-w-0">{title}</span>
        <span className="flex items-center gap-0.5 shrink-0">
          {headerRight ? (
            <span onClick={(e) => e.stopPropagation()} className="inline-flex items-center rounded p-0.5 hover:bg-slate-200/90">
              {headerRight}
            </span>
          ) : null}
          {open ? <ChevronDown size={18} className="text-slate-600" /> : <ChevronRight size={18} className="text-slate-600" />}
        </span>
      </button>
      {open && <div className="px-3 py-3 border-t border-slate-200">{children}</div>}
    </div>
  );
}

function OverviewPlaceholder({
  dossierRow,
  linkedFf,
}: {
  dossierRow: DossierPreviewRow;
  linkedFf: DossierPreviewRow | null;
}) {
  const dateOuverture = formatDateFr(dossierRow['date ouverture dosser'] || dossierRow.created_at);
  const dateOps = formatDateFr(dossierRow['Date début estimé des opérations']);
  const scope = String(dossierRow['Scope of work'] || dossierRow.scope || '—');
  const numero = String(dossierRow.code || dossierRow['Numero dossier'] || '—');
  const grille = String(dossierRow['Numéro de grille'] || dossierRow.reference_source || linkedFf?.code || '—');

  const steps = [
    { label: 'Ouverture', line1: dateOuverture, line2: `N°: ${numero}`, done: true },
    {
      label: 'Opérations',
      line1: dateOps !== '—' ? dateOps : '—',
      line2: scope,
      done: dateOps !== '—',
    },
    { label: 'Livraison', line1: 'En attente', line2: '', done: false },
    { label: 'Clôture', line1: 'En attente', line2: `Grille: ${grille}`, done: false },
    { label: 'Facturation', line1: 'En attente', line2: '', done: false },
  ];

  return (
    <div className="space-y-4">
      <div className="text-sm font-semibold text-slate-900">Cycle de vie du dossier</div>
      <div className="flex items-start gap-0 w-full overflow-x-auto pb-2">
        {steps.map((step, index) => (
          <div key={step.label} className="flex items-start min-w-[110px] flex-1">
            <div className="flex flex-col items-stretch w-full">
              <div className="flex items-center">
                <div
                  className={`h-0.5 flex-1 ${index === 0 ? 'opacity-0' : steps[index - 1]?.done ? 'bg-rose-700' : 'bg-slate-200'}`}
                />
                <div
                  className={`w-3 h-3 rounded-full shrink-0 ${step.done ? 'bg-rose-700' : 'bg-slate-300 ring-1 ring-slate-400'}`}
                />
                <div
                  className={`h-0.5 flex-1 ${index === steps.length - 1 ? 'opacity-0' : step.done ? 'bg-rose-700' : 'bg-slate-200'}`}
                />
              </div>
              <div className="mt-2 text-center px-1">
                <div className={`text-xs font-semibold ${step.done ? 'text-rose-900' : 'text-slate-600'}`}>{step.label}</div>
                <div className="text-[10px] text-slate-700 mt-0.5">{step.line1}</div>
                {step.line2 ? <div className="text-[10px] text-slate-500">{step.line2}</div> : null}
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        Jalons calculés à partir des dates et du périmètre dossier ; détail cargo et financier dans les autres onglets.
      </p>
    </div>
  );
}

function MainTabContent({
  activeTab,
  displayDossier,
  effectiveFf,
  cotationRow,
  cargoHeaderRows,
  cargoCbmComputation,
  cargoIsMaritime,
  totals,
  ffDeboursLines,
  ffPrestationsLines,
  onRefreshDossier,
  onOpenCotationPreview,
}: {
  activeTab: TabId;
  displayDossier: DossierPreviewRow;
  effectiveFf: DossierPreviewRow | null;
  cotationRow: Record<string, unknown> | null;
  cargoHeaderRows: CargoHeaderEntry[];
  cargoCbmComputation: ParsedCbmComputation | null;
  cargoIsMaritime: boolean;
  totals: ReturnType<typeof getFinancialTotals>;
  ffDeboursLines: Array<Record<string, unknown>>;
  ffPrestationsLines: Array<Record<string, unknown>>;
  onRefreshDossier: () => void | Promise<void>;
  onOpenCotationPreview: () => void;
}) {
  const statut = String(displayDossier.statut ?? '—');
  const eta = formatDateFr(displayDossier.ETA);
  const ata = formatDateFr(displayDossier.ATA);

  if (activeTab === 'overview') {
    return <OverviewPlaceholder dossierRow={displayDossier} linkedFf={effectiveFf} />;
  }

  if (activeTab === 'cargo') {
    const cot = cotationRow;
    const infoRows = [
      { label: 'Mode de transport', value: String(cot?.['mode de transport'] ?? cot?.mode_transport ?? '—') },
      { label: 'Mouvement', value: String(cot?.mouvement ?? '—') },
      { label: 'Terminale', value: String(cot?.terminale ?? '—') },
      { label: 'Scope', value: String(cot?.Scope ?? cot?.scope ?? '—') },
      { label: 'Région', value: String(cot?.Region ?? cot?.region ?? '—') },
    ];
    const modeLabel = cargoIsMaritime ? 'Maritime' : 'Aérien / autre';
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="text-sm font-semibold text-slate-900">Détails cargo</div>
          <button
            type="button"
            onClick={onOpenCotationPreview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500 bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-sky-500"
          >
            <Pencil size={14} aria-hidden />
            Mettre à jour
          </button>
        </div>
        {!cot && (
          <p className="text-sm text-slate-500">Aucune cotation chargée — impossible d&apos;afficher le cargo.</p>
        )}
        {cot && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {infoRows.map((r) => (
                <div key={r.label} className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{r.label}</div>
                  <div className="text-sm text-slate-900 mt-0.5">{r.value || '—'}</div>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-700">
                  Calcul CBM <span className="font-normal text-slate-500">({modeLabel})</span>
                </div>
              </div>
              {cargoCbmComputation ? (
                <CargoCbmReadOnlyTable computation={cargoCbmComputation} isMaritime={cargoIsMaritime} />
              ) : (
                <p className="rounded-lg border border-amber-100 bg-amber-50/80 px-3 py-2 text-sm text-amber-900">
                  Aucun calcul CBM enregistré sur cette cotation. Ouvrez la cotation et enregistrez le calcul CBM pour
                  afficher le tableau ici.
                </p>
              )}
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">Grille cargo (headers)</div>
              {cargoHeaderRows.length === 0 ? (
                <p className="text-sm text-slate-500">Aucun en-tête cargo enregistré sur cette cotation.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-left">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Champ</th>
                        <th className="px-3 py-2 font-semibold">Valeur</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cargoHeaderRows.map((h, idx) => (
                        <tr key={`cargo-main-${idx}`} className="border-t border-slate-100">
                          <td className="px-3 py-2 font-medium text-slate-700 align-top">
                            {h.designation_fr}
                            {h.designation_en ? (
                              <span className="block text-[10px] font-normal text-slate-500">{h.designation_en}</span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 text-slate-900 align-top">
                            <span className="break-all">{h.value || '—'}</span>
                            {(h.type_du_champs || h.option) && (
                              <span className="block text-[10px] text-slate-500 mt-0.5">
                                {[h.type_du_champs, h.option].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (activeTab === 'debours') {
    return (
      <div className="space-y-3">
        <div className="text-sm font-semibold text-slate-900">Débours — fiche financière</div>
        {!effectiveFf ? (
          <p className="text-sm text-slate-500">Aucune fiche financière liée.</p>
        ) : (
          <FinancialLinesTable lines={ffDeboursLines} emptyLabel="Aucune ligne de débours sur cette fiche." />
        )}
      </div>
    );
  }

  if (activeTab === 'facturation') {
    return (
      <div className="space-y-4">
        <div className="text-sm font-semibold text-slate-900">Facturation — fiche financière</div>
        {!effectiveFf ? (
          <p className="text-sm text-slate-500">Aucune fiche financière liée.</p>
        ) : (
          <>
            <div className="rounded-lg border border-slate-200 bg-white p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">TTC vente</div>
                <div className="text-lg font-semibold text-emerald-800">{fmtMoney(totals.totalAFacturer)} USD</div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">TTC achat</div>
                <div className="text-lg font-semibold text-slate-900">{fmtMoney(totals.totalDeboursAchat)} USD</div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Marge</div>
                <div className={`text-lg font-semibold ${totals.marge >= 0 ? 'text-blue-800' : 'text-rose-700'}`}>
                  {fmtMoney(totals.marge)} USD
                </div>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">Prestations</div>
              <FinancialLinesTable lines={ffPrestationsLines} emptyLabel="Aucune ligne de prestation sur cette fiche." />
            </div>
          </>
        )}
      </div>
    );
  }

  if (activeTab === 'checklist') {
    const dossierId = Number(displayDossier.ID ?? displayDossier.id);
    if (!Number.isFinite(dossierId)) {
      return <p className="text-sm text-amber-700">ID dossier invalide — impossible d&apos;afficher la checklist.</p>;
    }
    const modeTransport = String(
      cotationRow?.['mode de transport'] ??
        cotationRow?.mode_transport ??
        displayDossier['Mode de transport'] ??
        (displayDossier as Record<string, unknown>).mode_transport ??
        ''
    ).trim();
    const documentationRaw =
      displayDossier.documentation ?? (displayDossier as Record<string, unknown>)['documentation'];
    return (
      <DossierChecklistPanel
        dossierId={dossierId}
        documentationRaw={documentationRaw}
        modeTransport={modeTransport || '—'}
        onSaved={() => void onRefreshDossier()}
      />
    );
  }

  if (activeTab === 'douane') {
    const dossierId = Number(displayDossier.ID ?? displayDossier.id);
    if (!Number.isFinite(dossierId)) {
      return <p className="text-sm text-amber-700">ID dossier invalide — impossible d&apos;afficher le suivi douane.</p>;
    }
    const suiviRaw =
      displayDossier.suivi_douane ?? (displayDossier as Record<string, unknown>).suivi_douane;
    return (
      <div className="suivi-douane-panel-host flex-1 min-h-0">
        <SuiviDouanePanel dossierId={dossierId} suiviDouaneRaw={suiviRaw} onSaved={() => void onRefreshDossier()} />
      </div>
    );
  }

  if (activeTab === 'livraison') {
    return (
      <PlaceholderWorkflowTab
        title="Livraison"
        description="Planning et preuves de livraison. À relier aux jalons livraison."
        statut={statut}
        eta={eta}
        ata={ata}
      />
    );
  }

  if (activeTab === 'cloture') {
    return (
      <PlaceholderWorkflowTab
        title="Clôture"
        description="Validation de clôture dossier et lien avec la grille de facturation."
        statut={statut}
        eta={eta}
        ata={ata}
      />
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
      Section « {TAB_LABELS[activeTab]} » — contenu à étendre.
    </div>
  );
}

function FinancialLinesTable({
  lines,
  emptyLabel,
}: {
  lines: Array<Record<string, unknown>>;
  emptyLabel: string;
}) {
  if (lines.length === 0) {
    return <p className="text-sm text-slate-500">{emptyLabel}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-[11px]">
        <thead className="bg-slate-50 text-left border-b border-slate-200">
          <tr>
            <th className="px-2 py-2 font-semibold whitespace-nowrap">Désignation</th>
            <th className="px-2 py-2 font-semibold whitespace-nowrap">Unité</th>
            <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">Qty</th>
            <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">PU</th>
            <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">TTC</th>
            <th className="px-2 py-2 font-semibold text-right whitespace-nowrap bg-indigo-50/80">TTC achat</th>
            <th className="px-2 py-2 font-semibold text-right whitespace-nowrap">Marge</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, idx) => {
            const ttc = Number(line.ttc ?? line.totalHt ?? 0);
            const achat = Number(line.buy ?? 0) + Number(line.vatBuy ?? 0);
            const marge = Number(line.marge ?? ttc - achat);
            return (
              <tr key={`ln-${idx}`} className="border-t border-slate-100 hover:bg-slate-50/80">
                <td className="px-2 py-1.5 max-w-[220px]">{String(line.designation ?? '-')}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">{String(line.unit ?? line.uomSymbol ?? '-')}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{Number(line.qty ?? 0)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{fmtMoney(Number(line.up ?? 0))}</td>
                <td className="px-2 py-1.5 text-right tabular-nums font-medium text-emerald-800">{fmtMoney(ttc)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums bg-indigo-50/40">{fmtMoney(achat)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{fmtMoney(marge)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PlaceholderWorkflowTab({
  title,
  description,
  statut,
  eta,
  ata,
}: {
  title: string;
  description: string;
  statut: string;
  eta: string;
  ata: string;
}) {
  return (
    <div className="space-y-4 max-w-2xl">
      <div className="text-sm font-semibold text-slate-900">{title}</div>
      <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
      <div className="rounded-lg border border-slate-200 bg-white p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-[10px] font-semibold text-slate-500 uppercase">Statut dossier</div>
          <div className="font-medium text-slate-900">{statut}</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500 uppercase">ETA</div>
          <div>{eta}</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500 uppercase">ATA</div>
          <div>{ata}</div>
        </div>
      </div>
    </div>
  );
}
