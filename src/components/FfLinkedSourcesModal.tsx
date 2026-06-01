import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Loader2, X } from 'lucide-react';
import { DossierTabBar, DossierTabButton } from './DossierTabs';
import CotationPreviewModal from './CotationPreviewModal';
import GrilleFacturationModal from './GrilleFacturationModal';
import { supabase } from '../services/supabase';
import Swal from 'sweetalert2';

type TabId = 'cotation' | 'ff' | 'documents';

const DOC_BUCKET = 'cotation_docs_filles';

function parseStoredFilePaths(value: unknown): string[] {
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
}

function parseJsonArray(value: unknown): Array<Record<string, unknown>> {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter((x) => x && typeof x === 'object') as Array<Record<string, unknown>>;
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? (parsed.filter((x) => x && typeof x === 'object') as Array<Record<string, unknown>>) : [];
  } catch {
    return [];
  }
}

function parseStoredQuotationLines(raw: unknown): Array<Record<string, unknown>> {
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
          designation: String(row.designation || '-'),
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
        };
      })
      .filter((line) => String(line.designation || '').trim().length > 0);
  } catch {
    return [];
  }
}

function buildNoteSections(raw: unknown): Array<{ type: string; notes: string[] }> {
  if (!raw) return [];
  const normalize = (entry: unknown) => {
    if (!entry || typeof entry !== 'object') return null;
    const obj = entry as Record<string, unknown>;
    const type = String(obj.type || obj.label || 'Notes').trim();
    const notesRaw = obj.notes;
    const notes = Array.isArray(notesRaw)
      ? notesRaw.map((n) => String(n || '').trim()).filter(Boolean)
      : [String(notesRaw || '').trim()].filter(Boolean);
    if (!notes.length) return null;
    return { type, notes };
  };
  if (Array.isArray(raw)) {
    return raw.map(normalize).filter(Boolean) as Array<{ type: string; notes: string[] }>;
  }
  try {
    const parsed = JSON.parse(String(raw));
    if (Array.isArray(parsed)) {
      return parsed.map(normalize).filter(Boolean) as Array<{ type: string; notes: string[] }>;
    }
  } catch {
    // ignore
  }
  const noteText = String(raw || '').trim();
  return noteText ? [{ type: 'Notes', notes: [noteText] }] : [];
}

type DocEntry = { path: string; label: string; source: string };

export type FfLinkedSourcesModalProps = {
  isOpen: boolean;
  onClose: () => void;
  ffRow: Record<string, unknown> | null;
  cotationCode?: string;
};

export default function FfLinkedSourcesModal({ isOpen, onClose, ffRow, cotationCode }: FfLinkedSourcesModalProps) {
  const [tab, setTab] = useState<TabId>('cotation');
  const [cotationRow, setCotationRow] = useState<Record<string, unknown> | null>(null);
  const [cotationLoading, setCotationLoading] = useState(false);
  const [cotationDetailOpen, setCotationDetailOpen] = useState(false);
  const [selectedDocPath, setSelectedDocPath] = useState<string | null>(null);

  const effectiveCotationCode = useMemo(() => {
    const fromProp = String(cotationCode || '').trim();
    if (fromProp) return fromProp;
    return String(ffRow?.reference_source || '').trim();
  }, [cotationCode, ffRow?.reference_source]);

  const loadCotation = useCallback(async () => {
    const code = effectiveCotationCode;
    if (!code) {
      setCotationRow(null);
      return;
    }
    setCotationLoading(true);
    try {
      const { data, error } = await supabase.from('cotation').select('*').eq('code', code).maybeSingle();
      if (error) throw error;
      setCotationRow((data as Record<string, unknown>) || null);
    } catch (e) {
      console.error(e);
      setCotationRow(null);
      await Swal.fire({
        icon: 'error',
        title: 'Cotation',
        text: e instanceof Error ? e.message : 'Impossible de charger la cotation.',
      });
    } finally {
      setCotationLoading(false);
    }
  }, [effectiveCotationCode]);

  useEffect(() => {
    if (!isOpen) {
      setCotationDetailOpen(false);
      setSelectedDocPath(null);
      return;
    }
    void loadCotation();
  }, [isOpen, loadCotation]);

  const documentEntries = useMemo((): DocEntry[] => {
    const paths: DocEntry[] = [];
    const push = (list: string[], source: string) => {
      for (const path of list) {
        if (!paths.some((p) => p.path === path)) {
          paths.push({ path, label: path.split('/').pop() || path, source });
        }
      }
    };
    push(parseStoredFilePaths(cotationRow?.hasfile), 'Cotation');
    push(parseStoredFilePaths(ffRow?.hasfile), 'Fiche financière');
    return paths;
  }, [cotationRow?.hasfile, ffRow?.hasfile]);

  useEffect(() => {
    if (!isOpen) return;
    if (documentEntries.length === 0) {
      setSelectedDocPath(null);
      return;
    }
    if (!selectedDocPath || !documentEntries.some((d) => d.path === selectedDocPath)) {
      setSelectedDocPath(documentEntries[0].path);
    }
  }, [isOpen, documentEntries, selectedDocPath]);

  const selectedDocUrl = useMemo(() => {
    const path = String(selectedDocPath || '').trim();
    if (!path) return '';
    return supabase.storage.from(DOC_BUCKET).getPublicUrl(path).data.publicUrl;
  }, [selectedDocPath]);

  const noteSections = useMemo(() => buildNoteSections(cotationRow?.note), [cotationRow?.note]);

  const quotationDetails = useMemo(() => {
    if (!cotationRow) return [];
    return [
      ...parseStoredQuotationLines(cotationRow.debours),
      ...parseStoredQuotationLines(cotationRow.prestations),
    ];
  }, [cotationRow]);

  const cargoHeaders = useMemo(() => {
    const parsed = parseJsonArray(cotationRow?.headers);
    return parsed.map((h, idx) => ({
      id: String(h.id || idx),
      designation_fr: String(h.designation_fr || h.label || h.name || ''),
      designation_en: String(h.designation_en || ''),
      type_du_champs: String(h.type_du_champs || h.type || ''),
      option: String(h.option || ''),
      value: String(h.value || ''),
    }));
  }, [cotationRow?.headers]);

  const ffGrilleData = useMemo(() => {
    if (!ffRow) return undefined;
    return {
      code: String(ffRow.code || '-'),
      type_source: String(ffRow.type_source || '-'),
      reference_source: String(ffRow.reference_source || '-'),
      date_fiche: ffRow.created_at ? String(ffRow.created_at).slice(0, 10) : '',
      service_vendu: String(ffRow.service_vendu || ''),
      client: String(ffRow.client || ''),
      gestionnaire_dossier: String(ffRow.gestionnaire_dossier || ''),
      debours: ffRow.debours,
      prestation: ffRow.prestations ?? ffRow.prestation,
    };
  }, [ffRow]);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[185] flex flex-col bg-black/50 p-2 sm:p-3"
        role="presentation"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ff-sources-title"
          className="mx-auto flex h-[calc(100dvh-1rem)] w-full max-w-[min(96vw,1400px)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl sm:h-[calc(100dvh-1.5rem)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="min-w-0">
              <h2 id="ff-sources-title" className="truncate text-sm font-semibold text-slate-900">
                Cotation & fiche financière
              </h2>
              <p className="truncate text-[11px] text-slate-500">
                FF {String(ffRow?.code || '—')}
                {effectiveCotationCode ? ` · Cotation ${effectiveCotationCode}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-200"
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
          </div>

          <DossierTabBar className="shrink-0 border-b border-slate-200 px-3 pt-2">
            <DossierTabButton active={tab === 'cotation'} onClick={() => setTab('cotation')}>
              Cotation
            </DossierTabButton>
            <DossierTabButton active={tab === 'ff'} onClick={() => setTab('ff')}>
              Fiche financière
            </DossierTabButton>
            <DossierTabButton active={tab === 'documents'} onClick={() => setTab('documents')}>
              Documents
            </DossierTabButton>
          </DossierTabBar>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {tab === 'cotation' && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {cotationLoading && (
                  <div className="flex flex-1 items-center justify-center gap-2 p-4 text-sm text-slate-600">
                    <Loader2 size={18} className="animate-spin" />
                    Chargement de la cotation…
                  </div>
                )}
                {!cotationLoading && !effectiveCotationCode && (
                  <p className="p-4 text-sm text-amber-700">Aucune cotation liée à cette fiche financière.</p>
                )}
                {!cotationLoading && effectiveCotationCode && !cotationRow && (
                  <p className="p-4 text-sm text-amber-700">Cotation « {effectiveCotationCode} » introuvable.</p>
                )}
                {cotationRow && (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                      <CotationPreviewModal
                        isOpen
                        mode="view"
                        isEditMode={false}
                        embedExportPdfInIframe
                        embedExportPdfInline
                        embedInlineToolbarEnd={
                          <button
                            type="button"
                            onClick={() => setCotationDetailOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
                          >
                            <Eye size={14} />
                            Détail complet
                          </button>
                        }
                        row={
                          cotationRow as {
                            code?: string;
                            client?: string;
                            Scope?: string;
                            scope?: string;
                          }
                        }
                        documents={parseStoredFilePaths(cotationRow.hasfile)}
                        clientAddress={String(cotationRow.adresse || cotationRow.address || '')}
                        pocOptions={[]}
                        selectedPocId={null}
                        noteSections={noteSections}
                        cargoHeaders={cargoHeaders as never}
                        quotationDetails={quotationDetails as never}
                        onOpenDocumentViewer={(path) => {
                          setTab('documents');
                          setSelectedDocPath(path);
                        }}
                        getPreparedByLabel={(v) => String(v || '-')}
                        onClose={() => {}}
                        onSelectPoc={() => {}}
                        canUpdateCotation={false}
                        canSubmitCotation={false}
                        canDuplicateCotation={false}
                        canValidateCotation={false}
                        showPrimaryCotationActions={false}
                        showWonAction={false}
                        showRejectAction={false}
                        canShowRejectHistory={false}
                      />
                  </div>
                )}
              </div>
            )}

            {tab === 'ff' && (
              <div className="min-h-0 flex-1 overflow-hidden">
                {ffRow ? (
                  <GrilleFacturationModal embedded isOpen onClose={() => {}} data={ffGrilleData} />
                ) : (
                  <p className="p-4 text-sm text-amber-700">Fiche financière non disponible.</p>
                )}
              </div>
            )}

            {tab === 'documents' && (
              <div className="flex min-h-0 flex-1 flex-col gap-0 sm:flex-row">
                <div className="flex max-h-[40%] min-h-0 shrink-0 flex-col border-b border-slate-200 sm:max-h-none sm:w-[280px] sm:border-b-0 sm:border-r">
                  <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Fichiers ({documentEntries.length})
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto p-2">
                    {documentEntries.length === 0 ? (
                      <p className="px-1 py-4 text-center text-xs text-slate-500">Aucun document joint.</p>
                    ) : (
                      <ul className="space-y-1">
                        {documentEntries.map((doc) => (
                          <li key={doc.path}>
                            <button
                              type="button"
                              onClick={() => setSelectedDocPath(doc.path)}
                              className={`w-full rounded-md px-2 py-2 text-left text-[11px] transition ${
                                selectedDocPath === doc.path
                                  ? 'bg-indigo-50 font-semibold text-indigo-900 ring-1 ring-indigo-200'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span className="block truncate">{doc.label}</span>
                              <span className="text-[10px] font-normal text-slate-500">{doc.source}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-slate-100">
                  {selectedDocUrl ? (
                    <iframe
                      src={selectedDocUrl}
                      title={documentEntries.find((d) => d.path === selectedDocPath)?.label || 'Document'}
                      className="min-h-[240px] w-full flex-1 bg-white"
                    />
                  ) : (
                    <div className="flex flex-1 items-center justify-center p-6 text-sm text-slate-500">
                      Sélectionnez un document dans la liste.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <CotationPreviewModal
        isOpen={cotationDetailOpen && Boolean(cotationRow)}
        mode="view"
        isEditMode={false}
        overlayZClass="z-[195]"
        row={
          cotationRow as {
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
        noteSections={noteSections}
        cargoHeaders={cargoHeaders as never}
        quotationDetails={quotationDetails as never}
        onOpenDocumentViewer={(path) => {
          setTab('documents');
          setSelectedDocPath(path);
          setCotationDetailOpen(false);
        }}
        getPreparedByLabel={(v) => String(v || '-')}
        onClose={() => setCotationDetailOpen(false)}
        onSelectPoc={() => {}}
        canUpdateCotation={false}
        canSubmitCotation={false}
        canDuplicateCotation={false}
        canValidateCotation={false}
        showPrimaryCotationActions={false}
        showWonAction={false}
        showRejectAction={false}
        canShowRejectHistory={false}
      />
    </>
  );
}
