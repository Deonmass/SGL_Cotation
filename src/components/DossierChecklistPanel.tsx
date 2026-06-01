import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { File, FileText, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { supabase } from '../services/supabase';
import { insertShippingDocuments } from '../services/shippingDocumentsService';
import Swal from 'sweetalert2';
import { useAuth } from '../contexts/AuthContext';

export type DossierDocumentationItem = {
  id: string;
  type: string;
  numero: string;
  dateReception: string;
  fichier: Record<string, unknown>;
};

type ShippingDocRow = {
  id: number;
  designation: string | null;
  mode_transport: string | null;
};

const BUCKET = 'cotation_docs_filles';

function normalizeKey(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/** Libellé mode pour filtrer shipping_documents (priorité au code META : MARITIME, AIR…). */
export function resolveModeTransportLabel(metaMode?: string, transportMode?: string): string {
  const code = String(metaMode || '').trim().toUpperCase();
  if (code === 'MARITIME') return 'Maritime';
  if (code === 'AIR') return 'Aérien';
  if (code === 'ROUTE') return 'Routier';
  if (code === 'FLUVIAL') return 'Fluvial';
  const fromForm = String(transportMode || '').trim();
  if (fromForm && fromForm !== '—') return fromForm;
  return '';
}

export function matchesModeTransport(docMode: string, wantedLabel: string): boolean {
  const doc = normalizeKey(docMode);
  const wanted = normalizeKey(wantedLabel);
  if (!wanted || wanted === '—') return false;
  if (!doc) return false;
  if (doc === wanted) return true;
  const isAir = (k: string) => k === 'air' || k === 'aerien' || k.includes('aerien');
  if (isAir(doc) && isAir(wanted)) return true;
  if (doc.includes('marit') && wanted.includes('marit')) return true;
  if (doc.includes('rout') && wanted.includes('rout')) return true;
  if (doc.includes('fluv') && wanted.includes('fluv')) return true;
  return false;
}

function shippingDocModeForType(type: string, rows: ShippingDocRow[]): string {
  const key = normalizeKey(type);
  const row = rows.find((r) => normalizeKey(String(r.designation || '')) === key);
  return String(row?.mode_transport || '').trim();
}

function documentationTypeMatchesMode(type: string, rows: ShippingDocRow[], modeTransport: string): boolean {
  const docMode = shippingDocModeForType(type, rows);
  if (!docMode) return false;
  return matchesModeTransport(docMode, modeTransport);
}

/** PostgREST / Supabase errors are plain objects, not Error instances */
function errorMessageFromUnknown(err: unknown): string {
  if (err == null) return 'Erreur inconnue';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  const m = (err as { message?: unknown }).message;
  if (typeof m === 'string' && m.trim()) return m;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

export function parseDocumentationArray(raw: unknown): DossierDocumentationItem[] {
  if (raw == null || raw === '') return [];
  if (Array.isArray(raw)) {
    return raw
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const o = entry as Record<string, unknown>;
        return {
          id: String(o.id ?? `${Date.now()}-${Math.random()}`),
          type: String(o.type ?? ''),
          numero: String(o.numero ?? ''),
          dateReception: String(o.dateReception ?? o.date_reception ?? ''),
          fichier:
            o.fichier && typeof o.fichier === 'object' && !Array.isArray(o.fichier)
              ? (o.fichier as Record<string, unknown>)
              : {},
        };
      })
      .filter((x): x is DossierDocumentationItem => Boolean(x?.type));
  }
  const str = String(raw).trim();
  if (!str) return [];
  try {
    const p = JSON.parse(str);
    return parseDocumentationArray(p);
  } catch {
    return [];
  }
}

function fichierHasAttachment(f: Record<string, unknown>): boolean {
  if (!f || typeof f !== 'object') return false;
  const path = String(f.path ?? '').trim();
  const url = String(f.url ?? '').trim();
  const name = String(f.name ?? '').trim();
  return Boolean(path || url || name);
}

/** Affichage colonne Fichier : PDF si extension .pdf sur nom ou chemin */
function fichierAttachmentKind(f: Record<string, unknown>): 'pdf' | 'other' | 'none' {
  if (!fichierHasAttachment(f)) return 'none';
  const name = String(f.name ?? '').toLowerCase();
  const path = String(f.path ?? '').toLowerCase();
  if (name.endsWith('.pdf') || path.endsWith('.pdf') || path.includes('.pdf')) return 'pdf';
  return 'other';
}

export function documentationItemComplete(item: DossierDocumentationItem): boolean {
  return (
    Boolean(item.type?.trim())
    && Boolean(item.numero?.trim())
    && Boolean(item.dateReception?.trim())
    && fichierHasAttachment(item.fichier)
  );
}

/** Part du remplissage d'une ligne (0–1) : numéro, date de réception, pièce jointe */
function documentationItemFillFraction(item: DossierDocumentationItem): number {
  let n = 0;
  const slots = 3;
  if (String(item.numero ?? '').trim()) n += 1;
  if (String(item.dateReception ?? '').trim()) n += 1;
  if (fichierHasAttachment(item.fichier)) n += 1;
  return n / slots;
}

/** Pourcentage global : moyenne du remplissage par ligne ; 0 % si aucune ligne */
export function documentationProgressPercent(items: DossierDocumentationItem[]): number {
  if (items.length === 0) return 0;
  const sum = items.reduce((acc, it) => acc + documentationItemFillFraction(it), 0);
  return Math.round((sum / items.length) * 100);
}

function formatDisplayDate(isoOrYmd: string): string {
  const s = String(isoOrYmd || '').trim();
  if (!s) return '—';
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('fr-FR');
  return s;
}

type PersistProps = {
  mode?: 'persist';
  dossierId: number;
  documentationRaw: unknown;
  modeTransport: string;
  onSaved: () => void;
};

type DraftProps = {
  mode: 'draft';
  items: DossierDocumentationItem[];
  onItemsChange: (items: DossierDocumentationItem[]) => void;
  modeTransport: string;
};

type Props = PersistProps | DraftProps;

function isDraftProps(p: Props): p is DraftProps {
  return p.mode === 'draft';
}

export default function DossierChecklistPanel(props: Props) {
  const isDraft = isDraftProps(props);
  const modeTransport = props.modeTransport;
  const dossierId = isDraft ? 0 : props.dossierId;
  const documentationRaw = isDraft ? props.items : props.documentationRaw;

  const [items, setItems] = useState<DossierDocumentationItem[]>(() =>
    isDraft ? props.items : parseDocumentationArray(documentationRaw)
  );
  const [shippingRows, setShippingRows] = useState<ShippingDocRow[]>([]);
  const [loadingShip, setLoadingShip] = useState(true);
  const [saving, setSaving] = useState(false);
  const [singleEditItemId, setSingleEditItemId] = useState<string | null>(null);
  const [addShippingModalOpen, setAddShippingModalOpen] = useState(false);

  useEffect(() => {
    if (isDraft) {
      setItems(props.items);
    } else {
      setItems(parseDocumentationArray(documentationRaw));
    }
  }, [isDraft, isDraft ? props.items : documentationRaw]);

  const loadShipping = useCallback(async () => {
    setLoadingShip(true);
    try {
      const { data, error } = await supabase.from('shipping_documents').select('id, designation, mode_transport').order('designation');
      if (error) throw error;
      setShippingRows((data || []) as ShippingDocRow[]);
    } catch (e) {
      console.error(e);
      await Swal.fire({ icon: 'error', title: 'Erreur', text: errorMessageFromUnknown(e) });
    } finally {
      setLoadingShip(false);
    }
  }, []);

  useEffect(() => {
    void loadShipping();
  }, [loadShipping]);

  const filteredShipping = useMemo(() => {
    if (!modeTransport) return [];
    return shippingRows.filter((r) => {
      const m = String(r.mode_transport || '').trim();
      if (!m) return false;
      return matchesModeTransport(m, modeTransport);
    });
  }, [shippingRows, modeTransport]);

  const visibleItems = useMemo(() => {
    if (!modeTransport) return [];
    return items.filter((it) => documentationTypeMatchesMode(it.type, shippingRows, modeTransport));
  }, [items, shippingRows, modeTransport]);

  const typesInDossier = useMemo(
    () => new Set(visibleItems.map((i) => normalizeKey(i.type))),
    [visibleItems]
  );

  const draftOnItemsChange = isDraft ? props.onItemsChange : undefined;
  const draftOnItemsChangeRef = useRef(draftOnItemsChange);
  draftOnItemsChangeRef.current = draftOnItemsChange;

  useEffect(() => {
    if (!isDraft || loadingShip || !modeTransport) return;
    setItems((current) => {
      const pruned = current.filter((it) => documentationTypeMatchesMode(it.type, shippingRows, modeTransport));
      if (pruned.length !== current.length) {
        draftOnItemsChangeRef.current?.(pruned);
        return pruned;
      }
      return current;
    });
  }, [isDraft, loadingShip, modeTransport, shippingRows]);

  const persist = async (next: DossierDocumentationItem[]): Promise<boolean> => {
    if (isDraft) {
      setItems(next);
      props.onItemsChange(next);
      return true;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('dossier')
        .update({ documentation: JSON.stringify(next) })
        .eq('ID', dossierId);
      if (error) throw error;
      setItems(next);
      props.onSaved();
      return true;
    } catch (e) {
      console.error(e);
      const msg = errorMessageFromUnknown(e);
      const missingDocColumn =
        /documentation/i.test(msg) && (/Could not find|column.*schema/i.test(msg) || /PGRST204/i.test(msg));
      await Swal.fire({
        icon: 'error',
        title: 'Enregistrement impossible',
        text: missingDocColumn
          ? `${msg}\n\nAjoutez la colonne sur la table dossier (SQL Supabase) :\nALTER TABLE public.dossier ADD COLUMN IF NOT EXISTS documentation text;`
          : msg,
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  type DocFormPatch = { numero: string; dateReception: string; file?: File | null };

  const mergeItemWithFormPatch = async (it: DossierDocumentationItem, patch: DocFormPatch): Promise<DossierDocumentationItem> => {
    let fichier = { ...it.fichier };
    if (patch.file && patch.file.size > 0) {
      const safe = patch.file.name.replace(/[^\w.\-]+/g, '_');
      const path = `dossiers/${dossierId}/${it.id}_${safe}`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, patch.file, { upsert: true });
      if (upErr) throw upErr;
      fichier = { ...fichier, path, name: patch.file.name, bucket: BUCKET };
    }
    return {
      ...it,
      numero: patch.numero,
      dateReception: patch.dateReception,
      fichier,
    };
  };

  const handleSingleSaveFromModal = async (row: DocFormPatch & { id: string }) => {
    try {
      const it = items.find((i) => i.id === row.id);
      if (!it) return;
      const updated = isDraft
        ? {
            ...it,
            numero: row.numero,
            dateReception: row.dateReception,
            fichier:
              row.file && row.file.size > 0
                ? { name: row.file.name, pending: true }
                : it.fichier,
          }
        : await mergeItemWithFormPatch(it, row);
      const next = items.map((i) => (i.id === row.id ? updated : i));
      const ok = await persist(next);
      if (ok) setSingleEditItemId(null);
    } catch (e) {
      console.error(e);
      await Swal.fire({ icon: 'error', title: 'Enregistrement impossible', text: errorMessageFromUnknown(e) });
    }
  };

  const handleAdd = async (designation: string) => {
    const type = String(designation || '').trim();
    if (!type) return;
    if (typesInDossier.has(normalizeKey(type))) {
      await Swal.fire({ icon: 'info', title: 'Déjà ajouté', text: 'Ce document est déjà dans la documentation du dossier.' });
      return;
    }
    const entry: DossierDocumentationItem = {
      id: String(Date.now()),
      type,
      numero: '',
      dateReception: '',
      fichier: {},
    };
    await persist([...items, entry]);
  };

  const handleRemove = async (id: string) => {
    const ok = await Swal.fire({
      icon: 'warning',
      title: 'Retirer ce document ?',
      showCancelButton: true,
      confirmButtonText: 'Retirer',
      cancelButtonText: 'Annuler',
    });
    if (!ok.isConfirmed) return;
    await persist(items.filter((i) => i.id !== id));
  };

  const pct = documentationProgressPercent(visibleItems);

  const singleEditItem = singleEditItemId ? visibleItems.find((i) => i.id === singleEditItemId) : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Checklist Documents</h2>
          {modeTransport ? (
            <p className="text-[10px] text-slate-500">
              Mode de transport : <span className="font-semibold text-slate-700">{modeTransport}</span>
            </p>
          ) : (
            <p className="text-[10px] text-amber-700">Sélectionnez un mode de transport pour afficher les documents.</p>
          )}
        </div>
        <div className="flex min-w-[200px] max-w-md flex-1 items-center gap-2">
          <div className="relative h-2.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-slate-200 shadow-inner">
            <div
              className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{ width: `${pct}%` }}
            >
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-[120%] bg-gradient-to-r from-transparent via-white/30 to-transparent motion-reduce:animate-none animate-checklist-fill-shine"
                aria-hidden
              />
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold tabular-nums text-emerald-700 transition-all duration-500">{pct}%</span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        {/* 30 % — documents requis */}
        <div className="flex w-full shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:w-[30%] lg:min-w-[260px]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/90 px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <FileText size={16} className="shrink-0 text-slate-600" />
              <span className="truncate text-xs font-semibold text-slate-800">Documents requis</span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                title="Actualiser la liste"
                onClick={() => void loadShipping()}
                className="rounded p-1.5 text-slate-600 hover:bg-white hover:text-rose-800"
              >
                <RefreshCw size={15} className={loadingShip ? 'animate-spin' : ''} />
              </button>
              <button
                type="button"
                title="Ajouter un document à la liste référentielle"
                onClick={() => setAddShippingModalOpen(true)}
                className="rounded p-1.5 text-emerald-600 hover:bg-white hover:text-emerald-800"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>
          <div
            className={`shrink-0 w-full overflow-hidden bg-slate-200 transition-[height,opacity] duration-300 ${loadingShip ? 'h-0.5 opacity-100' : 'h-0 opacity-0'}`}
            aria-busy={loadingShip}
            aria-label={loadingShip ? 'Chargement des documents requis' : undefined}
          >
            {loadingShip ? (
              <div className="h-full w-full bg-slate-300/80">
                <div className="h-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)] animate-loading-progress" />
              </div>
            ) : null}
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-[1] border-b border-slate-200 bg-white">
                <tr className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2">Document</th>
                  <th className="px-2 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {!loadingShip && filteredShipping.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-3 py-6 text-center text-slate-500">
                      Aucun document pour le mode « {modeTransport || '—'} ».
                    </td>
                  </tr>
                )}
                {!loadingShip &&
                  filteredShipping
                    .filter((r) => !typesInDossier.has(normalizeKey(String(r.designation || ''))))
                    .map((r) => {
                      const label = String(r.designation || '—');
                      return (
                        <tr key={r.id} className="border-t border-slate-100">
                          <td className="px-3 py-2 text-slate-800">{label}</td>
                          <td className="px-2 py-2 text-right">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleAdd(label)}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              → Ajouter
                            </button>
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-3 py-2 text-[10px] text-slate-400">
            {(() => {
              const available = filteredShipping.filter(
                (r) => !typesInDossier.has(normalizeKey(String(r.designation || '')))
              ).length;
              return available === 1 ? '1 document disponible' : `${available} documents disponibles`;
            })()}
          </div>
        </div>

        {/* 70 % — documentation dossier */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/90 px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <FileText size={16} className="shrink-0 text-slate-600" />
              <span className="truncate text-xs font-semibold text-slate-800">Documentation du dossier</span>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-[1] border-b border-slate-200 bg-white">
                <tr className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2">Désignation</th>
                  <th className="px-2 py-2">Statut</th>
                  <th className="px-2 py-2">Date réception</th>
                  <th className="px-2 py-2 text-center">Fichier</th>
                  <th className="px-2 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {!modeTransport && (
                  <tr>
                    <td colSpan={5} className="px-3 py-10 text-center text-amber-700">
                      Mode de transport non défini — documents masqués.
                    </td>
                  </tr>
                )}
                {modeTransport && visibleItems.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-10 text-center text-slate-500">
                      Aucune documentation pour le mode « {modeTransport} » — ajoutez des documents depuis la colonne de gauche.
                    </td>
                  </tr>
                )}
                {visibleItems.map((it) => {
                  const hasFile = fichierHasAttachment(it.fichier);
                  const fileKind = fichierAttachmentKind(it.fichier);
                  return (
                    <tr key={it.id} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-medium text-slate-900">{it.type}</td>
                      <td className="px-2 py-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            hasFile ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {hasFile ? 'Obtenu' : 'En attente'}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-slate-700">{formatDisplayDate(it.dateReception)}</td>
                      <td className="px-2 py-2 text-center">
                        {fileKind === 'pdf' && (
                          <span className="inline-flex items-center justify-center gap-0.5 text-red-600" title="PDF joint">
                            <FileText size={18} strokeWidth={2.25} />
                            <span className="text-[9px] font-bold uppercase">PDF</span>
                          </span>
                        )}
                        {fileKind === 'other' && (
                          <span className="inline-flex justify-center text-slate-600" title={String(it.fichier.name || 'Fichier joint')}>
                            <File size={18} />
                          </span>
                        )}
                        {fileKind === 'none' && <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            title="Mise à jour"
                            disabled={saving}
                            onClick={() => setSingleEditItemId(it.id)}
                            className="inline-flex rounded-md border border-sky-300 bg-sky-50 p-1.5 text-sky-900 hover:bg-sky-100 disabled:opacity-40"
                          >
                            <Pencil size={14} aria-hidden />
                          </button>
                          <button
                            type="button"
                            title="Retirer"
                            disabled={saving}
                            onClick={() => void handleRemove(it.id)}
                            className="inline-flex rounded-md bg-rose-600 p-1.5 text-white hover:bg-rose-500 disabled:opacity-40"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2 text-[10px] text-slate-400">
            <span>
              {visibleItems.length} élément{visibleItems.length === 1 ? '' : 's'}
              {items.length > visibleItems.length
                ? ` (${items.length - visibleItems.length} masqué${items.length - visibleItems.length > 1 ? 's' : ''} — autre mode)`
                : ''}
            </span>
            <span>Tableau</span>
          </div>
        </div>
      </div>

      {addShippingModalOpen && (
        <AddShippingDocumentModal
          onClose={() => setAddShippingModalOpen(false)}
          onInserted={() => {
            setAddShippingModalOpen(false);
            void loadShipping();
          }}
        />
      )}
      {singleEditItem && (
        <SingleLineDocumentationModal
          item={singleEditItem}
          dossierId={dossierId}
          saving={saving}
          onClose={() => setSingleEditItemId(null)}
          onSave={(payload) => void handleSingleSaveFromModal(payload)}
        />
      )}
    </div>
  );
}

const SHIPPING_MODE_OPTIONS = [
  { value: 'aerien' as const, label: 'aerien' },
  { value: 'maritime' as const, label: 'maritime' },
  { value: 'routier' as const, label: 'routier' },
];

type ShippingModeValue = (typeof SHIPPING_MODE_OPTIONS)[number]['value'];

function AddShippingDocumentModal({
  onClose,
  onInserted,
}: {
  onClose: () => void;
  onInserted: () => void;
}) {
  const { agent } = useAuth();
  const [designation, setDesignation] = useState('');
  const [modes, setModes] = useState<Record<ShippingModeValue, boolean>>({
    aerien: false,
    maritime: false,
    routier: false,
  });
  const [createdBy, setCreatedBy] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const n = String(agent?.Nom || '').trim();
    const e = String(agent?.email || '').trim();
    if (n || e) setCreatedBy(n || e);
  }, [agent]);

  const toggleMode = (v: ShippingModeValue) => {
    setModes((m) => ({ ...m, [v]: !m[v] }));
  };

  const handleSubmit = async () => {
    const des = designation.trim();
    if (!des) {
      await Swal.fire({ icon: 'warning', title: 'Champ requis', text: 'Indiquez la désignation du document.' });
      return;
    }
    const selectedModes = (Object.keys(modes) as ShippingModeValue[]).filter((k) => modes[k]);
    if (selectedModes.length === 0) {
      await Swal.fire({
        icon: 'warning',
        title: 'Modes de transport',
        text: 'Cochez au moins un mode de transport (aerien, maritime ou routier).',
      });
      return;
    }
    setSubmitting(true);
    try {
      const rows = selectedModes.map((mode_transport) => ({
        designation: des,
        mode_transport,
        created_by: createdBy.trim() || null,
      }));
      const { inserted, skipped } = await insertShippingDocuments(rows);
      if (inserted === 0 && skipped > 0) {
        await Swal.fire({
          icon: 'info',
          title: 'Déjà présent',
          text: 'Ce document existe déjà pour le ou les modes sélectionnés.',
        });
        return;
      }
      const parts: string[] = [];
      if (inserted > 0) {
        parts.push(
          `${inserted} enregistrement${inserted > 1 ? 's' : ''} créé${inserted > 1 ? 's' : ''}`,
        );
      }
      if (skipped > 0) {
        parts.push(`${skipped} ignoré${skipped > 1 ? 's' : ''} (doublon)`);
      }
      await Swal.fire({
        icon: 'success',
        title: 'Documents référentiels',
        text: parts.join(' · ') || 'Les documents ont été ajoutés à la liste référentielle.',
        timer: 2200,
        showConfirmButton: false,
      });
      onInserted();
    } catch (e) {
      await Swal.fire({ icon: 'error', title: 'Insertion impossible', text: errorMessageFromUnknown(e) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[225] flex items-center justify-center bg-black/45 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-shipping-doc-title"
        className="flex w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 id="add-shipping-doc-title" className="text-base font-semibold text-slate-900">
            Ajouter un nouveau document
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Fermer"
          >
            <X size={20} />
          </button>
        </div>
        <div className="space-y-4 p-4">
          <label className="block text-xs font-semibold text-slate-800">
            Désignation <span className="text-rose-600">*</span>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="Entrez la désignation du document"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-400 focus:outline-none focus:ring-1 focus:ring-rose-300"
            />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-slate-800">
              Modes de transport <span className="text-rose-600">*</span>
            </legend>
            <p className="text-[11px] text-slate-500">Un enregistrement par mode coché sera créé dans la table shipping_documents.</p>
            <div className="flex flex-col gap-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3">
              {SHIPPING_MODE_OPTIONS.map(({ value, label }) => (
                <label key={value} className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                  <input
                    type="checkbox"
                    checked={modes[value]}
                    onChange={() => toggleMode(value)}
                    className="h-4 w-4 rounded border-slate-300 text-rose-700 focus:ring-rose-500"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-xs font-semibold text-slate-800">
            Créé par
            <input
              type="text"
              value={createdBy}
              onChange={(e) => setCreatedBy(e.target.value)}
              placeholder="Entrez votre nom"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-400 focus:outline-none focus:ring-1 focus:ring-rose-300"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmit()}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-500 disabled:opacity-50"
          >
            {submitting ? 'Enregistrement…' : 'Ajouter'}
          </button>
        </div>
      </div>
    </div>
  );
}

function SingleLineDocumentationModal({
  item,
  dossierId,
  saving,
  onClose,
  onSave,
}: {
  item: DossierDocumentationItem;
  dossierId: number;
  saving: boolean;
  onClose: () => void;
  onSave: (row: { id: string; numero: string; dateReception: string; file?: File | null }) => void;
}) {
  const [numero, setNumero] = useState(item.numero);
  const [dateReception, setDateReception] = useState(item.dateReception ? String(item.dateReception).slice(0, 10) : '');
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    setNumero(item.numero);
    setDateReception(item.dateReception ? String(item.dateReception).slice(0, 10) : '');
    setFile(null);
  }, [item.id, item.numero, item.dateReception]);

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/45 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Mise à jour — documentation</h3>
            <p className="mt-1 text-xs text-slate-500">
              Dossier #{dossierId} — enregistrement dans la colonne <code className="rounded bg-slate-100 px-1">documentation</code>.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-slate-800">{item.type}</div>
          <label className="block text-[10px] font-medium text-slate-500">
            Numéro
            <input
              className="mt-0.5 w-full rounded border border-slate-200 px-2 py-1.5 text-xs"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
            />
          </label>
          <label className="block text-[10px] font-medium text-slate-500">
            Date réception
            <input
              type="date"
              className="mt-0.5 w-full rounded border border-slate-200 px-2 py-1.5 text-xs"
              value={dateReception}
              onChange={(e) => setDateReception(e.target.value)}
            />
          </label>
          <label className="block text-[10px] font-medium text-slate-500">
            Document à attacher (PDF ou autre — bucket {BUCKET})
            <input
              type="file"
              className="mt-0.5 block w-full text-[11px] file:mr-2 file:rounded file:border-0 file:bg-slate-100 file:px-2 file:py-1"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {fichierHasAttachment(item.fichier) && (
            <p className="text-[10px] text-slate-500">
              Fichier actuel : {String(item.fichier.name || item.fichier.path || '—')}
              {fichierAttachmentKind(item.fichier) === 'pdf' ? ' (PDF)' : ''}. Choisir un nouveau fichier pour remplacer.
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave({ id: item.id, numero, dateReception, file })}
            className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
          >
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}
