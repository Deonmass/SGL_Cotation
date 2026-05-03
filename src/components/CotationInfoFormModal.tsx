import { Plus } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

interface PocOption {
  id: number;
  nom_complet: string;
  email?: string;
  contact?: string;
}

interface CotationInfoFormModalProps {
  isOpen: boolean;
  previewRow: any;
  regions: string[];
  services: string[];
  transportModes: string[];
  clientOptions: string[];
  natureCategoryOptions: string[];
  agentOptionsByRegion: Record<string, string[]>;
  infoPocOptions: PocOption[];
  selectedInfoPocId: number | null;
  pendingInfoFiles: File[];
  onClose: () => void;
  onSave: () => void;
  setPreviewRow: Dispatch<SetStateAction<any>>;
  setSelectedInfoPocId: Dispatch<SetStateAction<number | null>>;
  setPendingInfoFiles: Dispatch<SetStateAction<File[]>>;
  loadPocOptionsForClient: (clientName?: string) => Promise<void>;
  parseClientName: (value?: string | null) => string;
  toDateTimeLocalValue: (value?: string) => string;
  parseStoredFiles: (value?: string) => string[];
}

export default function CotationInfoFormModal({
  isOpen,
  previewRow,
  regions,
  services,
  transportModes,
  clientOptions,
  natureCategoryOptions,
  agentOptionsByRegion,
  infoPocOptions,
  selectedInfoPocId,
  pendingInfoFiles,
  onClose,
  onSave,
  setPreviewRow,
  setSelectedInfoPocId,
  setPendingInfoFiles,
  loadPocOptionsForClient,
  parseClientName,
  toDateTimeLocalValue,
  parseStoredFiles,
}: CotationInfoFormModalProps) {
  if (!isOpen || !previewRow) return null;
  const selectedRegion = String(previewRow.Region || previewRow.region || '').trim();
  const normalizedSelectedRegion = selectedRegion.toLowerCase();
  const regionalAgentOptions = Object.entries(agentOptionsByRegion).find(
    ([region]) => String(region).trim().toLowerCase() === normalizedSelectedRegion
  )?.[1] || [];
  const gestionnaireValue = String(previewRow.gestionnaire_cotation || '');
  const gestionnaireOptions = gestionnaireValue && !regionalAgentOptions.includes(gestionnaireValue)
    ? [gestionnaireValue, ...regionalAgentOptions]
    : regionalAgentOptions;

  return (
    <div className="fixed inset-0 z-[93] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-6xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-3">
          <h3 className="text-lg font-semibold text-slate-900">
            Modifier cotation <span className="ml-2 rounded-md border border-indigo-300 bg-indigo-100 px-2 py-0.5 text-sm text-indigo-700">{String(previewRow.code || '')}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>
        <div className="space-y-5 p-4 text-xs">
          <div>
            <h4 className="mb-2 border-b border-rose-200 pb-1 text-base font-semibold text-rose-700">Informations générales</h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <label className="text-xs font-semibold text-slate-700">Code
                <input value={String(previewRow.code || '')} readOnly className="mt-1 w-full rounded border border-slate-300 bg-slate-100 px-2 py-1.5 text-xs" />
              </label>
              <label className="text-xs font-semibold text-slate-700">Client *
                <select
                  value={String(parseClientName(previewRow.client) || '')}
                  onChange={(e) => {
                    const value = e.target.value;
                    setPreviewRow((prev: any) => ({ ...prev, client: value }));
                    void loadPocOptionsForClient(value);
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                >
                  <option value="">Sélectionner</option>
                  {clientOptions.map((client) => <option key={client} value={client}>{client}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">POC
                <select
                  value={String(selectedInfoPocId ?? '')}
                  onChange={(e) => setSelectedInfoPocId(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {infoPocOptions.length === 0 ? (
                    <option value="">Aucun POC</option>
                  ) : (
                    infoPocOptions.map((poc) => <option key={poc.id} value={poc.id}>{poc.nom_complet}</option>)
                  )}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">Region *
                <select
                  value={String(previewRow.Region || previewRow.region || '')}
                  onChange={(e) => {
                    const nextRegion = e.target.value;
                    const nextAgents = Object.entries(agentOptionsByRegion).find(
                      ([region]) => String(region).trim().toLowerCase() === String(nextRegion).trim().toLowerCase()
                    )?.[1] || [];
                    setPreviewRow((prev: any) => ({
                      ...prev,
                      Region: nextRegion,
                      region: nextRegion,
                      gestionnaire_cotation: nextAgents.includes(String(prev?.gestionnaire_cotation || ''))
                        ? String(prev?.gestionnaire_cotation || '')
                        : (nextAgents[0] || ''),
                    }));
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {regions.map((region) => <option key={region} value={region}>{region}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">Services *
                <select value={String(previewRow.service_vendu || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, service_vendu: e.target.value }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                  {services.map((service) => <option key={service} value={service}>{service}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">Gestionnaire *
                <select
                  value={gestionnaireValue}
                  onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, gestionnaire_cotation: e.target.value }))}
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                >
                  <option value="">Sélectionner un gestionnaire</option>
                  {gestionnaireOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">Référence email
                <input value={String(previewRow['Réference mail'] || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, 'Réference mail': e.target.value }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
              </label>
              <label className="text-xs font-semibold text-slate-700 md:col-span-2">Scope
                <input value={String(previewRow.Scope || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, Scope: e.target.value }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
              </label>
            </div>
          </div>

          <div>
            <h4 className="mb-2 border-b border-rose-200 pb-1 text-base font-semibold text-rose-700">Catégorisation de la cotation</h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <label className="text-xs font-semibold text-slate-700">Nature *
                <input value={String(previewRow.nature || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, nature: e.target.value }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
              </label>
              <label className="text-xs font-semibold text-slate-700">Catégorie Nature *
                <select value={String(previewRow.categorie_nature || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, categorie_nature: e.target.value }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                  <option value="">Sélectionner</option>
                  {natureCategoryOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">Mode de transport *
                <select value={String(previewRow['mode de transport'] || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, 'mode de transport': e.target.value }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                  {transportModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">Mouvement *
                <select value={String(previewRow.mouvement || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, mouvement: e.target.value }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                  {['Import', 'Export', 'Domestique'].map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
            </div>
          </div>

          <div>
            <h4 className="mb-2 border-b border-rose-200 pb-1 text-base font-semibold text-rose-700">Délais et langue</h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <label className="text-xs font-semibold text-slate-700">Date réception *
                <input type="datetime-local" value={toDateTimeLocalValue(String(previewRow.created_at || ''))} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, created_at: new Date(e.target.value).toISOString() }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
              </label>
              <label className="text-xs font-semibold text-slate-700">Deadline *
                <input type="datetime-local" value={toDateTimeLocalValue(String(previewRow.deadline || previewRow.Deadline || ''))} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, deadline: new Date(e.target.value).toISOString(), Deadline: new Date(e.target.value).toISOString() }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
              </label>
              <label className="text-xs font-semibold text-slate-700">Validité (entier) *
                <input type="number" step="1" min="0" value={String(previewRow.validité || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, validité: String(Math.max(0, Math.trunc(Number(e.target.value || 0)))) }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
              </label>
              <label className="text-xs font-semibold text-slate-700">Langue *
                <select value={String(previewRow.Langue || previewRow.langue || '')} onChange={(e) => setPreviewRow((prev: any) => ({ ...prev, Langue: e.target.value, langue: e.target.value }))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                  {['Français', 'Anglais'].map((lang) => <option key={lang} value={lang}>{lang}</option>)}
                </select>
              </label>
            </div>
          </div>
          <div>
            <h4 className="mb-2 border-b border-rose-200 pb-1 text-base font-semibold text-rose-700">Documents joints</h4>
            <div
              className="rounded border-2 border-dashed border-slate-300 p-4"
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const files = Array.from(e.dataTransfer.files || []);
                if (files.length > 0) setPendingInfoFiles((prev) => [...prev, ...files]);
              }}
            >
              <p className="mb-2 text-sm text-slate-600">Glisser-déposer des fichiers ici, ou cliquer sur Ajouter</p>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                <Plus size={14} />
                Ajouter
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setPendingInfoFiles((prev) => [...prev, ...files]);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                {parseStoredFiles(previewRow.hasfile).map((path) => (
                  <span key={path} className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600">{path.split('/').pop()}</span>
                ))}
                {pendingInfoFiles.map((file) => (
                  <span key={`${file.name}-${file.size}`} className="rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs text-indigo-700">{file.name}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t px-4 py-3">
          <button type="button" onClick={onClose} className="border px-3 py-1.5 text-xs">Annuler</button>
          <button
            type="button"
            onClick={onSave}
            className="bg-indigo-600 px-3 py-1.5 text-xs text-white"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}
