import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Eye, Plus, Trash2, X } from 'lucide-react';
import FfLinkedSourcesModal from './FfLinkedSourcesModal';
import DossierChecklistPanel, {
  resolveModeTransportLabel,
  type DossierDocumentationItem,
} from './DossierChecklistPanel';
import { DossierTabBar, DossierTabButton } from './DossierTabs';
import { supabase } from '../services/supabase';
import { useAuth } from '../contexts/AuthContext';
import Swal from 'sweetalert2';
import {
  AIR_CARGO_TABLE_COLUMNS,
  computeAirCargoSummaryFromRows,
  newAirCargoRow,
  patchAirCargoRowWithCbm,
  type OpenDossierAirCargoRow,
  computeCif,
  computeCargoSummary,
  declarationTypeRequiresRegularisation,
  CONTAINER_FIELD_GROUPS,
  CONVENTIONNELLE_CARGO_FIELD_GROUPS,
  CUSTOMS_CONFIG_FIELD_GROUPS,
  DEDOUANEMENT_FIELD_GROUPS,
  getExoFormFields,
  getGeneralFieldGroups,
  resolveOpenDossier2Field,
  MOV_OPTIONS,
  MODE_OPTIONS,
  newContainerRow,
  OPEN_DOSSIER2_TABS,
  type OpenDossier2Field,
  type OpenDossier2FieldGroup,
  type OpenDossier2TabId,
  type OpenDossierContainerRow,
} from '../data/openDossier2FormFields';
import type { ProcedureType } from '../data/suiviDouaneFields';

export type OpenDossier2Meta = {
  mov: string;
  mode: string;
};

export type OpenDossier2FormSlice = {
  dateOuverture: string;
  dateDebutEstime: string;
  eta: string;
  ata: string;
  transportMode: string;
  scopeOfWork: string;
  volume: string;
  client: string;
  personneContact: string;
  numCotation: string;
  service: string;
};

type FfRow = {
  id: number;
  code?: string | null;
  client?: string | null;
  region?: string | null;
  service_vendu?: string | null;
  'mode de transport'?: string | null;
};

type Props = {
  generatingNumber: boolean;
  dossierNumber: string;
  ffInput: string;
  ffLoading: boolean;
  ffSuggestionsOpen: boolean;
  ffSuggestions: FfRow[];
  eligibleCount: number;
  hasSelectedFf: boolean;
  selectedFfRow?: Record<string, unknown> | null;
  ffOptional?: boolean;
  lockedServiceCode?: string;
  meta: OpenDossier2Meta;
  form: OpenDossier2FormSlice;
  extraValues: Record<string, string>;
  containers: OpenDossierContainerRow[];
  airCargo: OpenDossierAirCargoRow[];
  documentationItems: DossierDocumentationItem[];
  montantVente: number;
  montantAchat: number;
  montantMarge: number;
  pocOptions: Array<{ label: string; value: string }>;
  saving: boolean;
  canSubmit: boolean;
  serviceBadgeClass: (v: unknown) => string;
  onClose: () => void;
  onGenerateDossierNumber: () => void;
  onMetaChange: (patch: Partial<OpenDossier2Meta>) => void;
  onFfInputChange: (value: string) => void;
  onFfFocus: () => void;
  onSelectFf: (row: FfRow) => void;
  onFormChange: (patch: Partial<OpenDossier2FormSlice>) => void;
  onExtraChange: (key: string, value: string) => void;
  onContainersChange: (rows: OpenDossierContainerRow[]) => void;
  onAirCargoChange: (rows: OpenDossierAirCargoRow[]) => void;
  onDocumentationChange: (items: DossierDocumentationItem[]) => void;
  onAddPoc: () => void;
  onSubmit: () => void;
};

const fmtUsd = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const FORM_GRID_CLASS = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4';

const CONTAINER_TABLE_COLUMNS = CONTAINER_FIELD_GROUPS.flatMap((group) => group.fields);

const FIELD_FOCUS = 'focus:border-red-800 focus:ring-red-200';

const normalizeKey = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const isKinshasaRegion = (regionRaw: string) => {
  const key = normalizeKey(regionRaw);
  return key === 'ouest' || key.includes('ouest') || key.includes('kinshasa') || key.includes('kin');
};

function filterDesignationsByRegion(
  rows: Array<{ designation: string; region: string }>,
  selectedRegion: string
): string[] {
  const regionKey = normalizeKey(selectedRegion);
  return rows
    .filter((row) => {
      if (!regionKey) return true;
      const rowRegion = normalizeKey(row.region);
      if (!rowRegion) return true;
      return rowRegion === regionKey || rowRegion.includes(regionKey) || regionKey.includes(rowRegion);
    })
    .map((row) => row.designation);
}

function matchesTransportMode(rowMode: string, wantedLabel: string) {
  const wanted = normalizeKey(wantedLabel);
  const mode = normalizeKey(rowMode);
  if (!wanted) return true;
  if (!mode) return true;
  return mode === wanted || mode.includes(wanted) || wanted.includes(mode);
}

function fieldGridColClass(field: OpenDossier2Field): string {
  if (field.key === 'shipperInfo' || field.key === 'consigneeInfo') return 'lg:col-span-2';
  if (field.inputType === 'file' || field.inputType === 'textarea') return 'lg:col-span-4';
  if (field.key === 'autresAjustementValeur' || field.key === 'personneContact') return 'lg:col-span-2';
  return '';
}

function InfoKvTable({ children }: { children: ReactNode }) {
  return (
    <table className="w-full border-collapse text-xs">
      <tbody>{children}</tbody>
    </table>
  );
}

type RefQuickAddTarget =
  | 'region'
  | 'client'
  | 'lignes_maritimes'
  | 'compagnie_aerienne'
  | 'points_entree'
  | 'bureau_douane'
  | 'entrepot_sous_douane'
  | 'agent';

const REF_TRANSPORT_MODES = ['Aérien', 'Maritime', 'Routier', 'Fluvial'] as const;

function quickAddTargetLabel(target: RefQuickAddTarget) {
  const labels: Record<RefQuickAddTarget, string> = {
    region: 'Nouvelle région',
    client: 'Nouveau client',
    lignes_maritimes: 'Nouvelle ligne maritime',
    compagnie_aerienne: 'Nouvelle compagnie aérienne',
    points_entree: "Nouveau point d'entrée",
    bureau_douane: 'Nouveau bureau de dédouanement',
    entrepot_sous_douane: 'Nouvel entrepôt sous douane',
    agent: 'Nouvel utilisateur (déclarant / gestionnaire)',
  };
  return labels[target];
}

function suggestSourceToQuickAddTarget(
  source: OpenDossier2Field['suggestSource'],
  fieldKey: string
): RefQuickAddTarget | null {
  if (fieldKey === 'declarant') return 'agent';
  if (fieldKey === 'gestionnaireDossier') return null;
  if (source === 'lignes_maritimes') return 'lignes_maritimes';
  if (source === 'compagnie_aerienne') return 'compagnie_aerienne';
  if (source === 'points_entree') return 'points_entree';
  if (source === 'bureau_douane') return 'bureau_douane';
  if (source === 'entrepot_sous_douane') return 'entrepot_sous_douane';
  return null;
}

function QuickAddRefModal({
  target,
  defaultTransportMode,
  defaultRegion,
  regionOptions,
  onClose,
  onSaved,
}: {
  target: RefQuickAddTarget;
  defaultTransportMode: string;
  defaultRegion: string;
  regionOptions: string[];
  onClose: () => void;
  onSaved: (primaryValue: string) => void;
}) {
  const { agent } = useAuth();
  const createdBy = String(agent?.email || agent?.Nom || 'SYSTEM');
  const [saving, setSaving] = useState(false);
  const [designation, setDesignation] = useState('');
  const [ville, setVille] = useState('');
  const [nom, setNom] = useState('');
  const [modeTransport, setModeTransport] = useState(defaultTransportMode || '');
  const [region, setRegion] = useState(defaultRegion || '');
  const [email, setEmail] = useState('');

  useEffect(() => {
    setRegion(defaultRegion || '');
  }, [defaultRegion, target]);

  const submit = async () => {
    setSaving(true);
    try {
      let primary = '';
      if (target === 'region') {
        primary = designation.trim();
        if (!primary) return void Swal.fire('Info', 'La désignation est requise.', 'info');
        const { error } = await supabase.from('regions').insert([{ designation: primary, created_by: createdBy }]);
        if (error) throw error;
      } else if (target === 'client') {
        primary = nom.trim();
        if (!primary) return void Swal.fire('Info', 'Le nom client est requis.', 'info');
        const { error } = await supabase.from('clients').insert([{ nom: primary, statut: true }]);
        if (error) throw error;
      } else if (target === 'lignes_maritimes' || target === 'compagnie_aerienne') {
        primary = designation.trim();
        if (!primary) return void Swal.fire('Info', 'La désignation est requise.', 'info');
        const table = target === 'compagnie_aerienne' ? 'compagnie_aerienne' : 'lignes_maritimes';
        const { error } = await supabase.from(table).insert([{ designation: primary, created_by: createdBy }]);
        if (error) throw error;
      } else if (target === 'points_entree') {
        primary = designation.trim();
        if (!primary) return void Swal.fire('Info', 'La désignation est requise.', 'info');
        const { error } = await supabase.from('points_entree').insert([
          {
            designation: primary,
            ville: ville.trim() || null,
            region: region.trim() || null,
            created_by: createdBy,
          },
        ]);
        if (error) throw error;
      } else if (target === 'bureau_douane') {
        primary = designation.trim();
        if (!primary) return void Swal.fire('Info', 'La désignation est requise.', 'info');
        const { error } = await supabase.from('bureau_douane').insert([
          { designation: primary, region: region.trim() || null, created_by: createdBy },
        ]);
        if (error) throw error;
      } else if (target === 'entrepot_sous_douane') {
        primary = designation.trim();
        if (!primary) return void Swal.fire('Info', 'La désignation est requise.', 'info');
        const { error } = await supabase.from('entrepot_aeroportuaire').insert([
          { designation: primary, 'mode de transport': modeTransport.trim() || null, created_by: createdBy },
        ]);
        if (error) throw error;
      } else if (target === 'agent') {
        primary = nom.trim();
        if (!primary) return void Swal.fire('Info', 'Le nom est requis.', 'info');
        const { error } = await supabase.from('AGENTS').insert([
          { Nom: primary, REGION: region.trim() || null, email: email.trim() || null },
        ]);
        if (error) throw error;
      }
      onSaved(primary);
      onClose();
      void Swal.fire({ icon: 'success', title: 'Enregistré', timer: 1400, showConfirmButton: false });
    } catch (e) {
      void Swal.fire('Erreur', e instanceof Error ? e.message : 'Enregistrement impossible.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[180] flex items-center justify-center bg-black/40 p-4" onMouseDown={onClose}>
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">{quickAddTargetLabel(target)}</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3">
          {(target === 'region' ||
            target === 'lignes_maritimes' ||
            target === 'compagnie_aerienne' ||
            target === 'points_entree' ||
            target === 'bureau_douane' ||
            target === 'entrepot_sous_douane') && (
            <label className="block text-xs font-semibold text-slate-700">
              Désignation *
              <input
                className={`mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm ${FIELD_FOCUS}`}
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
              />
            </label>
          )}
          {target === 'points_entree' && (
            <>
              <label className="block text-xs font-semibold text-slate-700">
                Ville
                <input
                  className={`mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm ${FIELD_FOCUS}`}
                  value={ville}
                  onChange={(e) => setVille(e.target.value)}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Région
                <select
                  className={`mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm ${FIELD_FOCUS}`}
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                >
                  <option value="">—</option>
                  {regionOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {target === 'bureau_douane' && (
            <label className="block text-xs font-semibold text-slate-700">
              Région
              <select
                className={`mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm ${FIELD_FOCUS}`}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              >
                <option value="">—</option>
                {regionOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(target === 'client' || target === 'agent') && (
            <label className="block text-xs font-semibold text-slate-700">
              Nom *
              <input
                className={`mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm ${FIELD_FOCUS}`}
                value={nom}
                onChange={(e) => setNom(e.target.value)}
              />
            </label>
          )}
          {target === 'entrepot_sous_douane' && (
            <label className="block text-xs font-semibold text-slate-700">
              Mode transport
              <select
                className={`mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm ${FIELD_FOCUS}`}
                value={modeTransport}
                onChange={(e) => setModeTransport(e.target.value)}
              >
                <option value="">—</option>
                {REF_TRANSPORT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          )}
          {target === 'agent' && (
            <>
              <label className="block text-xs font-semibold text-slate-700">
                Région
                <select
                  className={`mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm ${FIELD_FOCUS}`}
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                >
                  <option value="">—</option>
                  {regionOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                E-mail (optionnel)
                <input
                  type="email"
                  className={`mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm ${FIELD_FOCUS}`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            </>
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700">
            Annuler
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void submit()}
            className="rounded-lg bg-red-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}

function FieldLabelRow({
  label,
  labelClass,
  onAddRef,
  onAddPoc,
  disabled,
}: {
  label: string;
  labelClass: string;
  onAddRef?: () => void;
  onAddPoc?: () => void;
  disabled?: boolean;
}) {
  if (onAddPoc) {
    return (
      <span className="mb-1 flex items-center justify-between">
        <span className={`text-xs font-semibold ${labelClass}`}>{label}</span>
        <button type="button" onClick={onAddPoc} disabled={disabled} className="text-[11px] font-semibold text-indigo-700 hover:underline disabled:opacity-40">
          Ajouter
        </button>
      </span>
    );
  }
  return (
    <span className="mb-1 flex items-center justify-between gap-1">
      <span className={`text-xs font-semibold ${labelClass}`}>{label}</span>
      {onAddRef ? (
        <button
          type="button"
          title="Ajouter"
          disabled={disabled}
          onClick={onAddRef}
          className="inline-flex shrink-0 items-center justify-center bg-transparent p-0.5 text-red-900 hover:text-red-700 disabled:opacity-40"
        >
          <Plus size={13} strokeWidth={2.5} />
        </button>
      ) : null}
    </span>
  );
}

function InfoKvRow({ label, children, onAdd }: { label: string; children: ReactNode; onAdd?: () => void }) {
  return (
    <tr className="border-b border-slate-100 last:border-0">
      <td className="w-[40%] bg-slate-50 px-2.5 py-2 align-top text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        <div className="flex items-start justify-between gap-1">
          <span>{label}</span>
          {onAdd ? (
            <button
              type="button"
              title="Ajouter"
              onClick={onAdd}
              className="inline-flex shrink-0 items-center justify-center bg-transparent p-0.5 text-red-900 hover:text-red-700"
            >
              <Plus size={13} strokeWidth={2.5} />
            </button>
          ) : null}
        </div>
      </td>
      <td className="px-2.5 py-2 align-top font-medium text-slate-800">{children}</td>
    </tr>
  );
}

function FormCategorySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-5 last:mb-0">
      <h3 className="mb-3 border-b border-red-100 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-red-900">
        {title}
      </h3>
      {children}
    </div>
  );
}

function TabPanel({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div
      className={`transition-all duration-300 ease-out ${
        active ? 'animate-in fade-in slide-in-from-right-2 max-h-[9999px] opacity-100' : 'pointer-events-none max-h-0 overflow-hidden opacity-0'
      }`}
    >
      {active ? children : null}
    </div>
  );
}

function FieldInput({
  field,
  value,
  disabled,
  pocOptions,
  declarantSuggestions,
  declarantSuggestionsOpen,
  onDeclarantFocus,
  onDeclarantBlur,
  textSuggestions,
  suggestOpen,
  onSuggestFocus,
  onSuggestBlur,
  onChange,
  onAddPoc,
  onAddRef,
  wrapperClassName = '',
}: {
  field: OpenDossier2Field;
  value: string;
  disabled: boolean;
  pocOptions: Array<{ label: string; value: string }>;
  declarantSuggestions?: string[];
  declarantSuggestionsOpen?: boolean;
  onDeclarantFocus?: () => void;
  onDeclarantBlur?: () => void;
  textSuggestions?: string[];
  suggestOpen?: boolean;
  onSuggestFocus?: () => void;
  onSuggestBlur?: () => void;
  onChange: (v: string) => void;
  onAddPoc?: () => void;
  onAddRef?: () => void;
  wrapperClassName?: string;
}) {
  const wrap = `block ${wrapperClassName}`.trim();
  const labelClass =
    field.highlight === 'red' ? 'text-rose-600' : field.highlight === 'green' ? 'text-emerald-700' : 'text-slate-700';
  const baseClass = `w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm transition focus:outline-none focus:ring-2 ${FIELD_FOCUS} ${
    field.disabled ? 'bg-slate-100 text-slate-600' : 'bg-white'
  }`;

  if (field.inputType === 'file') {
    return (
      <label className={wrap}>
        <FieldLabelRow label={field.label} labelClass={labelClass} onAddRef={onAddRef} disabled={disabled} />
        <input
          type="file"
          disabled={disabled}
          className={`${baseClass} file:mr-3 file:rounded file:border-0 file:bg-emerald-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-emerald-800`}
          onChange={(e) => onChange(e.target.files?.[0]?.name || '')}
        />
        {value ? <p className="mt-1 text-[11px] text-slate-500">{value}</p> : null}
      </label>
    );
  }

  if (field.inputType === 'textarea') {
    return (
      <label className={wrap}>
        <FieldLabelRow label={field.label} labelClass={labelClass} onAddRef={onAddRef} disabled={disabled} />
        <textarea rows={2} className={baseClass} value={value} disabled={disabled || field.disabled} onChange={(e) => onChange(e.target.value)} />
      </label>
    );
  }

  if (field.key === 'personneContact') {
    return (
      <label className={wrap}>
        <FieldLabelRow label={field.label} labelClass={labelClass} onAddPoc={onAddPoc} disabled={disabled} />
        <select className={baseClass} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">Sélectionner un POC</option>
          {pocOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.key === 'declarant') {
    return (
      <label className={`${wrap} relative`}>
        <FieldLabelRow label={field.label} labelClass={labelClass} onAddRef={onAddRef} disabled={disabled} />
        <input
          className={baseClass}
          value={value}
          disabled={disabled}
          placeholder="Saisir ou choisir un déclarant"
          onFocus={onDeclarantFocus}
          onChange={(e) => onChange(e.target.value)}
        />
        {declarantSuggestionsOpen && (declarantSuggestions || []).length > 0 && (
          <div className="absolute left-0 right-0 z-30 mt-1 max-h-40 overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
            {(declarantSuggestions || [])
              .filter((name) => {
                const q = value.trim().toLowerCase();
                if (!q) return true;
                return name.toLowerCase().includes(q);
              })
              .slice(0, 25)
              .map((name) => (
                  <button
                    key={`declarant-${name}`}
                    type="button"
                    className="w-full rounded-md px-2 py-1.5 text-left text-[11px] text-slate-700 hover:bg-slate-50"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onChange(name);
                      onDeclarantBlur?.();
                    }}
                  >
                    {name}
                  </button>
              ))}
          </div>
        )}
      </label>
    );
  }

  if (textSuggestions !== undefined) {
    const filtered = textSuggestions
      .filter((item) => {
        const q = value.trim().toLowerCase();
        if (!q) return true;
        return item.toLowerCase().includes(q);
      })
      .slice(0, 25);
    return (
      <label className={`${wrap} relative`}>
        <FieldLabelRow label={field.label} labelClass={labelClass} onAddRef={onAddRef} disabled={disabled} />
        <input
          className={baseClass}
          value={value}
          disabled={disabled}
          placeholder={`Saisir ou choisir — ${field.label}`}
          onFocus={onSuggestFocus}
          onChange={(e) => onChange(e.target.value)}
        />
        {suggestOpen && filtered.length > 0 && (
          <div className="absolute left-0 right-0 z-30 mt-1 max-h-40 overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
            {filtered.map((item) => (
              <button
                key={`${field.key}-suggest-${item}`}
                type="button"
                className="w-full rounded-md px-2 py-1.5 text-left text-[11px] text-slate-700 hover:bg-slate-50"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(item);
                  onSuggestBlur?.();
                }}
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </label>
    );
  }

  if (field.inputType === 'select') {
    if (field.key === 'typeDeclaration') {
      const needsRegularisation = declarationTypeRequiresRegularisation(value);
      return (
        <div className={wrap}>
          <FieldLabelRow label={field.label} labelClass={labelClass} onAddRef={onAddRef} disabled={disabled} />
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
            <select
              className={`${baseClass} lg:max-w-xs lg:shrink-0`}
              value={value}
              disabled={disabled || field.disabled}
              onChange={(e) => onChange(e.target.value)}
            >
              <option value="">—</option>
              {(field.options || []).map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            {needsRegularisation ? (
              <p className="text-xs font-medium leading-snug text-amber-800">
                Ce type de déclaration va nécessiter une régularisation.
              </p>
            ) : null}
          </div>
        </div>
      );
    }
    return (
      <label className={wrap}>
        <FieldLabelRow label={field.label} labelClass={labelClass} onAddRef={onAddRef} disabled={disabled} />
        <select className={baseClass} value={value} disabled={disabled || field.disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {(field.options || []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label className={wrap}>
      <FieldLabelRow label={field.label} labelClass={labelClass} onAddRef={onAddRef} disabled={disabled} />
      <input
        type={field.inputType === 'date' ? 'date' : field.inputType === 'number' ? 'number' : 'text'}
        className={baseClass}
        value={value}
        disabled={disabled || field.disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function SegmentGroup({
  options,
  value,
  disabled,
  onChange,
  compact = false,
}: {
  options: readonly string[];
  value: string;
  disabled?: boolean;
  onChange: (v: string) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          disabled={disabled}
          onClick={() => onChange(opt)}
          className={`rounded-md font-semibold transition-all duration-200 ${
            compact ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
          } ${
            value === opt ? 'bg-red-900 text-white shadow-sm' : 'border border-slate-300 bg-white text-slate-600 hover:bg-red-50'
          } disabled:opacity-40`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export default function OpenDossier2Modal(props: Props) {
  const {
    generatingNumber,
    dossierNumber,
    ffInput,
    ffLoading,
    ffSuggestionsOpen,
    ffSuggestions,
    eligibleCount,
    hasSelectedFf,
    selectedFfRow = null,
    ffOptional = false,
    lockedServiceCode = '',
    meta,
    form,
    extraValues,
    containers,
    airCargo,
    documentationItems,
    montantVente,
    montantAchat,
    montantMarge,
    pocOptions,
    saving,
    canSubmit,
    serviceBadgeClass,
    onClose,
    onGenerateDossierNumber,
    onMetaChange,
    onFfInputChange,
    onFfFocus,
    onSelectFf,
    onFormChange,
    onExtraChange,
    onContainersChange,
    onAirCargoChange,
    onDocumentationChange,
    onAddPoc,
    onSubmit,
  } = props;

  const [tab, setTab] = useState<OpenDossier2TabId>('general');
  const [douaneSubTab, setDouaneSubTab] = useState<'prededouanement' | 'dedouanement' | 'regularisation'>('prededouanement');
  const [exoProcedure, setExoProcedure] = useState<ProcedureType>('capital');
  const [clientSuggestions, setClientSuggestions] = useState<string[]>([]);
  const [clientSuggestionsOpen, setClientSuggestionsOpen] = useState(false);
  const [regionOptions, setRegionOptions] = useState<string[]>([]);
  const [agents, setAgents] = useState<Array<{ nom: string; region: string }>>([]);
  const [declarantSuggestionsOpen, setDeclarantSuggestionsOpen] = useState(false);
  const [activeSuggestField, setActiveSuggestField] = useState<string | null>(null);
  const [lignesMaritimes, setLignesMaritimes] = useState<string[]>([]);
  const [compagniesAeriennes, setCompagniesAeriennes] = useState<string[]>([]);
  const [pointsEntreeRef, setPointsEntreeRef] = useState<Array<{ designation: string; region: string }>>([]);
  const [bureauxDouaneRef, setBureauxDouaneRef] = useState<Array<{ designation: string; region: string }>>([]);
  const [entrepotsSousDouaneRef, setEntrepotsSousDouaneRef] = useState<Array<{ designation: string; mode: string }>>([]);
  const [quickAdd, setQuickAdd] = useState<{ target: RefQuickAddTarget; fieldKey?: string } | null>(null);
  const [ffSourcesOpen, setFfSourcesOpen] = useState(false);

  const reloadReferenceData = useCallback(async () => {
    const [
      { data: clientsData },
      { data: regionsData },
      { data: agentsData },
      { data: lignesData },
      { data: compagniesAeriennesData },
      { data: pointsData },
      { data: bureauxData },
      { data: entrepotsData },
    ] = await Promise.all([
      supabase.from('clients').select('nom').order('nom', { ascending: true }).limit(800),
      supabase.from('regions').select('designation').order('designation', { ascending: true }),
      supabase.from('AGENTS').select('email, Nom, REGION').order('Nom', { ascending: true }),
      supabase.from('lignes_maritimes').select('designation').order('designation', { ascending: true }),
      supabase.from('compagnie_aerienne').select('designation').order('designation', { ascending: true }),
      supabase.from('points_entree').select('designation, region').order('designation', { ascending: true }),
      supabase.from('bureau_douane').select('designation, region').order('designation', { ascending: true }),
      supabase.from('entrepot_aeroportuaire').select('designation, "mode de transport"').order('designation', { ascending: true }),
    ]);
    setClientSuggestions(
      Array.from(
        new Set(
          ((clientsData || []) as Array<Record<string, unknown>>)
            .map((row) => String(row.nom || '').trim())
            .filter(Boolean)
        )
      )
    );
    setRegionOptions(
      Array.from(
        new Set(
          ((regionsData || []) as Array<Record<string, unknown>>)
            .map((row) => String(row.designation || '').trim())
            .filter(Boolean)
        )
      )
    );
    setAgents(
      ((agentsData || []) as Array<Record<string, unknown>>)
        .map((row) => ({
          nom: String(row.Nom || '').trim(),
          region: String(row.REGION || '').trim(),
        }))
        .filter((row) => row.nom)
    );
    setLignesMaritimes(
      Array.from(
        new Set(
          ((lignesData || []) as Array<Record<string, unknown>>)
            .map((row) => String(row.designation || '').trim())
            .filter(Boolean)
        )
      )
    );
    setCompagniesAeriennes(
      Array.from(
        new Set(
          ((compagniesAeriennesData || []) as Array<Record<string, unknown>>)
            .map((row) => String(row.designation || '').trim())
            .filter(Boolean)
        )
      )
    );
    setPointsEntreeRef(
      ((pointsData || []) as Array<Record<string, unknown>>)
        .map((row) => ({
          designation: String(row.designation || '').trim(),
          region: String(row.region || '').trim(),
        }))
        .filter((row) => row.designation)
    );
    setBureauxDouaneRef(
      ((bureauxData || []) as Array<Record<string, unknown>>)
        .map((row) => ({
          designation: String(row.designation || '').trim(),
          region: String(row.region || '').trim(),
        }))
        .filter((row) => row.designation)
    );
    setEntrepotsSousDouaneRef(
      ((entrepotsData || []) as Array<Record<string, unknown>>)
        .map((row) => ({
          designation: String(row.designation || '').trim(),
          mode: String(row['mode de transport'] || row.mode_transport || '').trim(),
        }))
        .filter((row) => row.designation)
    );
  }, []);

  useEffect(() => {
    void reloadReferenceData();
  }, [reloadReferenceData]);

  const openQuickAdd = (target: RefQuickAddTarget, fieldKey?: string) => {
    setQuickAdd({ target, fieldKey });
  };

  const applyQuickAddValue = (target: RefQuickAddTarget, value: string, fieldKey?: string) => {
    switch (target) {
      case 'region':
        onExtraChange('region', value);
        break;
      case 'client':
        onFormChange({ client: value });
        break;
      case 'lignes_maritimes':
      case 'compagnie_aerienne':
        onExtraChange('shippingLine', value);
        break;
      case 'points_entree':
        onExtraChange('pointEntree', value);
        break;
      case 'bureau_douane':
        onExtraChange('bureauDedouanement', value);
        break;
      case 'entrepot_sous_douane':
        onExtraChange('entrepotSousDouane', value);
        break;
      case 'agent':
        if (fieldKey === 'declarant') onExtraChange('declarant', value);
        else onExtraChange('gestionnaireDossier', value);
        break;
      default:
        break;
    }
  };

  const selectedRegion = String(extraValues.region || '').trim();
  const hasClientForNumber = String(form.client || '').trim().length > 0;
  const hasServiceForNumber = String(form.service || '').trim().length > 0;
  const canGenerateDossierNumber = Boolean(selectedRegion && hasClientForNumber && hasServiceForNumber);

  useEffect(() => {
    setExoProcedure(isKinshasaRegion(selectedRegion) ? 'capital' : 'provincial');
  }, [selectedRegion]);

  const formUnlocked = ffOptional || hasSelectedFf;
  const disabled = !formUnlocked;
  const showFfLinkedSummary = hasSelectedFf;
  const isMaritime = meta.mode === 'MARITIME';
  const isAir = meta.mode === 'AIR';
  const modeExpedition = extraValues.modeExpedition || '';
  const isConventionnelle = isMaritime && modeExpedition === 'Conventionnelle';

  const statutFiscal = extraValues.statutFiscalDouanier || '';
  const isExo = statutFiscal === 'EXO';
  const titreExo = extraValues.titreExoForm || '';
  const typeDeclaration = extraValues.typeDeclaration || '';
  const showRegularisation = declarationTypeRequiresRegularisation(typeDeclaration);

  const visibleTabs = useMemo(() => {
    if (isMaritime || isAir) return OPEN_DOSSIER2_TABS;
    return OPEN_DOSSIER2_TABS.filter((t) => t.id !== 'cargo');
  }, [isMaritime, isAir]);

  const filteredClientSuggestions = useMemo(() => {
    const q = String(form.client || '').trim().toLowerCase();
    if (!q) return clientSuggestions.slice(0, 25);
    return clientSuggestions.filter((name) => name.toLowerCase().includes(q)).slice(0, 25);
  }, [clientSuggestions, form.client]);

  const transportLabelForRefs = resolveModeTransportLabel(meta.mode, form.transportMode);

  const declarantSuggestions = useMemo(() => {
    const regionKey = normalizeKey(selectedRegion);
    const names = agents
      .filter((agent) => {
        if (!regionKey) return true;
        const agentRegion = normalizeKey(agent.region);
        return agentRegion === regionKey || agentRegion.includes(regionKey) || regionKey.includes(agentRegion);
      })
      .map((agent) => agent.nom);
    return Array.from(new Set(names));
  }, [agents, selectedRegion]);

  const gestionnaireSuggestions = useMemo(() => {
    const regionKey = normalizeKey(selectedRegion);
    const names = agents
      .filter((agent) => {
        if (!regionKey) return true;
        const agentRegion = normalizeKey(agent.region);
        return agentRegion === regionKey || agentRegion.includes(regionKey) || regionKey.includes(agentRegion);
      })
      .map((agent) => agent.nom);
    return Array.from(new Set(names));
  }, [agents, selectedRegion]);

  const filteredPointsEntree = useMemo(
    () => filterDesignationsByRegion(pointsEntreeRef, selectedRegion),
    [pointsEntreeRef, selectedRegion]
  );

  const filteredBureauxDouane = useMemo(
    () => filterDesignationsByRegion(bureauxDouaneRef, selectedRegion),
    [bureauxDouaneRef, selectedRegion]
  );

  const filteredEntrepotsSousDouane = useMemo(
    () =>
      entrepotsSousDouaneRef
        .filter((row) => matchesTransportMode(row.mode, transportLabelForRefs))
        .map((row) => row.designation),
    [entrepotsSousDouaneRef, transportLabelForRefs]
  );

  const getFieldSuggestions = (field: OpenDossier2Field): string[] => {
    switch (field.suggestSource) {
      case 'lignes_maritimes':
        return lignesMaritimes;
      case 'compagnie_aerienne':
        return compagniesAeriennes;
      case 'points_entree':
        return filteredPointsEntree;
      case 'bureau_douane':
        return filteredBureauxDouane;
      case 'entrepot_sous_douane':
        return filteredEntrepotsSousDouane;
      case 'gestionnaire_region':
        return gestionnaireSuggestions;
      default:
        return [];
    }
  };

  const airCargoSummary = useMemo(() => computeAirCargoSummaryFromRows(airCargo), [airCargo]);

  const generalFieldGroups = useMemo(() => getGeneralFieldGroups(meta.mode), [meta.mode]);

  const cargoSummary = useMemo(() => {
    if (isAir) {
      return {
        count20ft: 0,
        count40ft: 0,
        totalContainers: airCargoSummary.lineCount,
        totalPoids: airCargoSummary.poids,
        totalVolume: airCargoSummary.cbm,
      };
    }
    if (isConventionnelle) {
      const totalPoids = Number(String(extraValues.poidsMasse || '').replace(',', '.')) || 0;
      const totalVolume = Number(String(form.volume || extraValues.volume || '').replace(',', '.')) || 0;
      return {
        count20ft: 0,
        count40ft: 0,
        totalContainers: 0,
        totalPoids,
        totalVolume,
      };
    }
    return computeCargoSummary(containers);
  }, [containers, isAir, airCargoSummary, isConventionnelle, extraValues.poidsMasse, extraValues.volume, form.volume]);

  const exoFields = useMemo(() => {
    if (!isExo || !titreExo) return [];
    return getExoFormFields(titreExo, exoProcedure, isMaritime);
  }, [isExo, titreExo, exoProcedure, isMaritime]);

  useEffect(() => {
    const cif = computeCif(extraValues);
    if (cif !== (extraValues.cif || '')) onExtraChange('cif', cif);
  }, [extraValues.valeurFob, extraValues.fret, extraValues.assurance, extraValues.autresAjustementValeur]);

  useEffect(() => {
    if (!showRegularisation && douaneSubTab === 'regularisation') {
      setDouaneSubTab('prededouanement');
    }
  }, [showRegularisation, douaneSubTab]);

  const readField = (field: OpenDossier2Field) => {
    if (field.bindForm && field.key in form) {
      return String(form[field.key as keyof OpenDossier2FormSlice] ?? '');
    }
    if (field.key === 'cif') return computeCif(extraValues);
    return extraValues[field.key] ?? '';
  };

  const writeField = (field: OpenDossier2Field, value: string) => {
    if (field.bindForm && field.key in form) {
      onFormChange({ [field.key]: value } as Partial<OpenDossier2FormSlice>);
    } else {
      onExtraChange(field.key, value);
    }
  };

  const updateContainer = (id: string, patch: Partial<OpenDossierContainerRow>) => {
    onContainersChange(containers.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const updateAirCargo = (id: string, patch: Partial<OpenDossierAirCargoRow>) => {
    onAirCargoChange(airCargo.map((row) => (row.id === id ? patchAirCargoRowWithCbm(row, patch) : row)));
  };

  const modeTransportLabel = resolveModeTransportLabel(meta.mode, form.transportMode);

  const renderFieldGroup = (
    group: OpenDossier2FieldGroup,
    options?: {
      filterField?: (field: OpenDossier2Field) => boolean;
      readValue?: (field: OpenDossier2Field) => string;
      writeValue?: (field: OpenDossier2Field, value: string) => void;
    }
  ) => {
    const fields = group.fields
      .filter((f) => !f.hidden)
      .filter((f) => !options?.filterField || options.filterField(f));
    if (fields.length === 0) return null;
    return (
      <FormCategorySection key={group.title} title={group.title}>
        <div className={FORM_GRID_CLASS}>
          {fields.map((rawField) => {
            const field = resolveOpenDossier2Field(rawField, meta.mode) ?? rawField;
            const textSuggestions = field.suggestSource ? getFieldSuggestions(field) : undefined;
            const quickAddTarget = suggestSourceToQuickAddTarget(field.suggestSource, field.key);
            return (
              <FieldInput
                key={field.key}
                field={field}
                value={options?.readValue ? options.readValue(field) : readField(field)}
                disabled={disabled}
                pocOptions={pocOptions}
                declarantSuggestions={field.key === 'declarant' ? declarantSuggestions : undefined}
                declarantSuggestionsOpen={field.key === 'declarant' ? declarantSuggestionsOpen : false}
                onDeclarantFocus={field.key === 'declarant' ? () => setDeclarantSuggestionsOpen(true) : undefined}
                onDeclarantBlur={field.key === 'declarant' ? () => setDeclarantSuggestionsOpen(false) : undefined}
                textSuggestions={field.key === 'declarant' ? undefined : textSuggestions}
                suggestOpen={field.suggestSource ? activeSuggestField === field.key : false}
                onSuggestFocus={field.suggestSource ? () => setActiveSuggestField(field.key) : undefined}
                onSuggestBlur={field.suggestSource ? () => setActiveSuggestField(null) : undefined}
                onAddRef={quickAddTarget ? () => openQuickAdd(quickAddTarget, field.key) : undefined}
                wrapperClassName={fieldGridColClass(field)}
                onChange={(v) => (options?.writeValue ? options.writeValue(field, v) : writeField(field, v))}
                onAddPoc={onAddPoc}
              />
            );
          })}
        </div>
      </FormCategorySection>
    );
  };

  const customsFieldFilter = (field: OpenDossier2Field) => {
    if (field.key === 'typeExo' || field.key === 'titreExoForm') return isExo;
    if (field.key === 'typeDeclaration') return isExo;
    return true;
  };

  return (
    <div className="fixed inset-0 z-[171] flex flex-col bg-slate-100 animate-in fade-in duration-200">
      <div className="flex h-full w-full flex-col overflow-hidden">
        {/* Barre titre */}
        <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-red-950 via-red-900 to-red-800 px-4 py-3 text-white shadow-md">
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">
              {dossierNumber ? `Ouverture dossier - ${dossierNumber}` : 'Ouverture dossier'}
            </h1>
            <p className="text-[11px] text-red-100">
              {form.service || 'Service'} · {meta.mode || '—'}
              {lockedServiceCode ? ` · ${lockedServiceCode}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={generatingNumber || Boolean(dossierNumber) || !canGenerateDossierNumber}
              title={
                canGenerateDossierNumber
                  ? undefined
                  : 'Renseignez la région, le client et le service avant de générer le numéro'
              }
              onClick={onGenerateDossierNumber}
              className="rounded-lg border border-white/30 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generatingNumber ? 'Génération…' : 'Générer numéro de dossier'}
            </button>
            <button
              type="button"
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-red-900 shadow-sm disabled:opacity-50"
              disabled={!canSubmit || saving}
              onClick={onSubmit}
            >
              {saving ? 'Création…' : 'Créer le dossier'}
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-2 text-white/90 transition hover:bg-white/15 hover:text-white">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Deux colonnes principales : identification | onglets */}
        <div className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden lg:flex-row lg:items-stretch">
          {/* Colonne gauche — identification & synthèse (pleine hauteur) */}
          <aside className="flex min-h-0 w-full shrink-0 flex-col self-stretch border-b border-slate-200 bg-white lg:w-[min(360px,30%)] lg:min-w-[280px] lg:border-b-0 lg:border-r">
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
              <InfoKvTable>
                <InfoKvRow label="Numéro dossier">
                  <span className="text-sm text-slate-500">{generatingNumber ? 'Génération…' : dossierNumber || ''}</span>
                </InfoKvRow>
                <InfoKvRow label="Fiche financière">
                  <div className="relative">
                    <input
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm font-normal"
                      value={ffInput}
                      placeholder={ffLoading ? 'Chargement...' : 'Saisir ou choisir'}
                      onFocus={onFfFocus}
                      onChange={(e) => onFfInputChange(e.target.value)}
                    />
                    {ffSuggestionsOpen && (
                      <div className="absolute left-0 right-0 z-30 mt-1 max-h-48 overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
                        {ffSuggestions.length === 0 ? (
                          <div className="px-2 py-2 text-[11px] text-slate-500">Aucune fiche trouvée.</div>
                        ) : (
                          ffSuggestions.map((row) => (
                            <button
                              key={`ff2-suggest-${row.id}`}
                              type="button"
                              className="w-full rounded-md px-2 py-2 text-left transition hover:bg-slate-50"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => onSelectFf(row)}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-indigo-700">{String(row.code || '-')}</span>
                                {lockedServiceCode ? (
                                  <span className="inline-flex rounded-full bg-red-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                                    {lockedServiceCode}
                                  </span>
                                ) : (
                                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${serviceBadgeClass(row.service_vendu)}`}>
                                    {String(row.service_vendu || '-')}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-[11px] text-slate-700">{String(row.client || '-')}</div>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </InfoKvRow>
                <InfoKvRow label="Région">
                  <select
                    className={`w-full rounded border border-slate-300 px-2 py-1.5 text-sm ${FIELD_FOCUS}`}
                    value={selectedRegion}
                    disabled={disabled}
                    onChange={(e) => {
                      const next = e.target.value;
                      onExtraChange('region', next);
                      if (!declarantSuggestions.includes(extraValues.declarant || '')) {
                        onExtraChange('declarant', '');
                      }
                    }}
                  >
                    <option value="">Sélectionner une région</option>
                    {regionOptions.map((region) => (
                      <option key={region} value={region}>
                        {region}
                      </option>
                    ))}
                  </select>
                </InfoKvRow>
                <InfoKvRow label="MOV">
                  <SegmentGroup options={MOV_OPTIONS} value={meta.mov} disabled={disabled} compact onChange={(v) => onMetaChange({ mov: v })} />
                </InfoKvRow>
                <InfoKvRow label="Mode">
                  <SegmentGroup options={MODE_OPTIONS} value={meta.mode} disabled={disabled} compact onChange={(v) => onMetaChange({ mode: v })} />
                </InfoKvRow>
                <InfoKvRow label="Client">
                  <div className="relative">
                    <input
                      className={`w-full rounded border border-slate-300 px-2 py-1.5 text-sm font-normal ${FIELD_FOCUS}`}
                      value={form.client}
                      placeholder="Saisir ou choisir un client"
                      disabled={disabled}
                      onFocus={() => setClientSuggestionsOpen(true)}
                      onChange={(e) => {
                        onFormChange({ client: e.target.value });
                        setClientSuggestionsOpen(true);
                      }}
                    />
                    {clientSuggestionsOpen && filteredClientSuggestions.length > 0 && (
                      <div className="absolute left-0 right-0 z-30 mt-1 max-h-40 overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
                        {filteredClientSuggestions.map((name) => (
                          <button
                            key={`client-suggest-${name}`}
                            type="button"
                            className="w-full rounded-md px-2 py-1.5 text-left text-[11px] text-slate-700 hover:bg-slate-50"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              onFormChange({ client: name });
                              setClientSuggestionsOpen(false);
                            }}
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </InfoKvRow>
                <InfoKvRow label="Service">
                  <span className="text-[11px] leading-snug">{form.service || '—'}</span>
                </InfoKvRow>
                {showFfLinkedSummary && (
                  <>
                    <InfoKvRow label="Cotation">
                      <span>{form.numCotation || '—'}</span>
                    </InfoKvRow>
                    <InfoKvRow label="Vente (USD)">
                      <span className="font-semibold text-emerald-700">{fmtUsd(montantVente)}</span>
                    </InfoKvRow>
                    <InfoKvRow label="Achat (USD)">
                      <span className="font-semibold text-amber-700">{fmtUsd(montantAchat)}</span>
                    </InfoKvRow>
                    <InfoKvRow label="Marge (USD)">
                      <span className="font-semibold text-indigo-700">{fmtUsd(montantMarge)}</span>
                    </InfoKvRow>
                  </>
                )}
              </InfoKvTable>

              {showFfLinkedSummary && selectedFfRow && (
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <button
                    type="button"
                    onClick={() => setFfSourcesOpen(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-700 to-blue-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm hover:from-indigo-600 hover:to-blue-500"
                  >
                    <Eye size={16} />
                    Voir cotation, FF & documents
                  </button>
                </div>
              )}

              {!formUnlocked && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                  {ffOptional
                    ? 'Vous pouvez lier une fiche financière ou continuer sans.'
                    : 'Sélectionnez une fiche financière pour déverrouiller la saisie.'}
                </div>
              )}
            </div>
          </aside>

          {/* Colonne droite — onglets & contenu */}
          <div className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-slate-50 ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
            <DossierTabBar className="px-3 pt-2">
              {visibleTabs.map((t) => (
                <DossierTabButton key={t.id} active={tab === t.id} disabled={disabled} onClick={() => setTab(t.id)}>
                  {t.label}
                </DossierTabButton>
              ))}
            </DossierTabBar>

            <div className="flex-1 overflow-y-auto p-4">
            <TabPanel active={tab === 'general'}>
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-semibold text-slate-900">Informations générales</h2>
                {isMaritime || isAir ? (
                  <div className="space-y-1">
                    {generalFieldGroups.map((group) => renderFieldGroup(group))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">Formulaire général pour {meta.mode || 'ce mode'} — champs communs à compléter.</p>
                )}
              </section>
            </TabPanel>

            <TabPanel active={tab === 'cargo' && (isMaritime || isAir)}>
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">Détails Cargo</h2>
                  {(isMaritime && !isConventionnelle) || isAir ? (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        isAir
                          ? onAirCargoChange([...airCargo, newAirCargoRow()])
                          : onContainersChange([...containers, newContainerRow()])
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <Plus size={14} /> Ajouter une ligne
                    </button>
                  ) : null}
                </div>
                {isAir ? (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 animate-in fade-in duration-300">
                    <table className="w-full min-w-[960px] text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="w-8 px-2 py-2">#</th>
                          {AIR_CARGO_TABLE_COLUMNS.map((field) => (
                            <th key={field.key} className="whitespace-nowrap px-2 py-2">
                              {field.label}
                            </th>
                          ))}
                          <th className="w-12 px-2 py-2 text-right"> </th>
                        </tr>
                      </thead>
                      <tbody>
                        {airCargo.length === 0 ? (
                          <tr>
                            <td colSpan={AIR_CARGO_TABLE_COLUMNS.length + 2} className="px-3 py-8 text-center text-sm text-slate-500">
                              Aucune ligne — cliquez sur « Ajouter une ligne ».
                            </td>
                          </tr>
                        ) : (
                          airCargo.map((row, idx) => (
                            <tr key={row.id} className="border-t border-slate-100">
                              <td className="px-2 py-1.5 text-slate-500">{idx + 1}</td>
                              {AIR_CARGO_TABLE_COLUMNS.map((field) => {
                                const val = String(row[field.key as keyof OpenDossierAirCargoRow] ?? '');
                                return (
                                  <td key={`${row.id}-${field.key}`} className="px-2 py-1.5">
                                    {field.inputType === 'select' ? (
                                      <select
                                        className={`w-full min-w-[100px] rounded border border-slate-300 px-1.5 py-1 text-xs ${FIELD_FOCUS}`}
                                        value={val}
                                        disabled={disabled}
                                        onChange={(e) =>
                                          updateAirCargo(row.id, {
                                            [field.key]: e.target.value,
                                          } as Partial<OpenDossierAirCargoRow>)
                                        }
                                      >
                                        <option value="">—</option>
                                        {(field.options || []).map((o) => (
                                          <option key={o} value={o}>
                                            {o}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <input
                                        type="number"
                                        className={`w-full min-w-[72px] rounded border border-slate-300 px-1.5 py-1 text-xs ${
                                          field.disabled ? 'bg-slate-100 text-slate-600' : ''
                                        } ${FIELD_FOCUS}`}
                                        value={val}
                                        disabled={disabled || field.disabled}
                                        readOnly={field.disabled}
                                        onChange={(e) =>
                                          updateAirCargo(row.id, {
                                            [field.key]: e.target.value,
                                          } as Partial<OpenDossierAirCargoRow>)
                                        }
                                      />
                                    )}
                                  </td>
                                );
                              })}
                              <td className="px-2 py-1.5 text-right">
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => onAirCargoChange(airCargo.filter((r) => r.id !== row.id))}
                                  className="rounded p-1 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : isConventionnelle ? (
                  <div className="animate-in fade-in duration-300">
                    {CONVENTIONNELLE_CARGO_FIELD_GROUPS.map((group) => renderFieldGroup(group))}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 animate-in fade-in duration-300">
                    <table className="w-full min-w-[960px] text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-2 py-2 w-8">#</th>
                          {CONTAINER_TABLE_COLUMNS.map((field) => (
                            <th key={field.key} className="px-2 py-2 whitespace-nowrap">
                              {field.label}
                            </th>
                          ))}
                          <th className="px-2 py-2 text-right w-12"> </th>
                        </tr>
                      </thead>
                      <tbody>
                        {containers.length === 0 ? (
                          <tr>
                            <td colSpan={CONTAINER_TABLE_COLUMNS.length + 2} className="px-3 py-8 text-center text-sm text-slate-500">
                              Aucune ligne — cliquez sur « Ajouter une ligne ».
                            </td>
                          </tr>
                        ) : (
                          containers.map((ctr, idx) => (
                            <tr key={ctr.id} className="border-t border-slate-100">
                              <td className="px-2 py-1.5 text-slate-500">{idx + 1}</td>
                              {CONTAINER_TABLE_COLUMNS.map((field) => {
                                const val = String(ctr[field.key as keyof OpenDossierContainerRow] ?? '');
                                const isReeferOnly = field.key === 'temperatureRequise' || field.key === 'conditionTransport';
                                const cellDisabled = disabled || (isReeferOnly && ctr.type !== 'Reefer');
                                return (
                                  <td key={`${ctr.id}-${field.key}`} className="px-2 py-1.5">
                                    {field.inputType === 'select' ? (
                                      <select
                                        className={`w-full min-w-[88px] rounded border border-slate-300 px-1.5 py-1 text-xs ${FIELD_FOCUS}`}
                                        value={val}
                                        disabled={cellDisabled}
                                        onChange={(e) =>
                                          updateContainer(ctr.id, { [field.key]: e.target.value } as Partial<OpenDossierContainerRow>)
                                        }
                                      >
                                        {field.key === 'conditionTransport' ? <option value="">—</option> : null}
                                        {(field.options || []).map((o) => (
                                          <option key={o} value={o}>
                                            {o}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <input
                                        className={`w-full min-w-[72px] rounded border border-slate-300 px-1.5 py-1 text-xs ${FIELD_FOCUS}`}
                                        value={val}
                                        disabled={cellDisabled}
                                        onChange={(e) =>
                                          updateContainer(ctr.id, { [field.key]: e.target.value } as Partial<OpenDossierContainerRow>)
                                        }
                                      />
                                    )}
                                  </td>
                                );
                              })}
                              <td className="px-2 py-1.5 text-right">
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => onContainersChange(containers.filter((c) => c.id !== ctr.id))}
                                  className="rounded p-1 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-red-900">Résumé cargo</h3>
                  {isAir ? (
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-5">
                      <div className="rounded-md border border-slate-100 bg-white px-2 py-2">
                        <p className="text-[10px] text-slate-500">Nombre de lignes</p>
                        <p className="font-bold text-slate-900">{airCargoSummary.lineCount}</p>
                      </div>
                      <div className="rounded-md border border-slate-100 bg-white px-2 py-2">
                        <p className="text-[10px] text-slate-500">Nombre de colis</p>
                        <p className="font-bold text-slate-900">{airCargoSummary.nombreColis.toLocaleString('fr-FR')}</p>
                      </div>
                      <div className="rounded-md border border-slate-100 bg-white px-2 py-2">
                        <p className="text-[10px] text-slate-500">CBM total</p>
                        <p className="font-bold text-slate-900">{airCargoSummary.cbm.toLocaleString('fr-FR')}</p>
                      </div>
                      <div className="rounded-md border border-slate-100 bg-white px-2 py-2">
                        <p className="text-[10px] text-slate-500">Poids total</p>
                        <p className="font-bold text-slate-900">{airCargoSummary.poids.toLocaleString('fr-FR')}</p>
                      </div>
                      <div className="rounded-md border border-slate-100 bg-white px-2 py-2">
                        <p className="text-[10px] text-slate-500">Poids volume total</p>
                        <p className="font-bold text-slate-900">{airCargoSummary.poidsVolume.toLocaleString('fr-FR')}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-5">
                      <div className="rounded-md bg-white px-2 py-2 border border-slate-100">
                        <p className="text-[10px] text-slate-500">Total 20ft</p>
                        <p className="font-bold text-slate-900">{cargoSummary.count20ft}</p>
                      </div>
                      <div className="rounded-md bg-white px-2 py-2 border border-slate-100">
                        <p className="text-[10px] text-slate-500">Total 40ft</p>
                        <p className="font-bold text-slate-900">{cargoSummary.count40ft}</p>
                      </div>
                      <div className="rounded-md bg-white px-2 py-2 border border-slate-100">
                        <p className="text-[10px] text-slate-500">Total conteneurs</p>
                        <p className="font-bold text-slate-900">{cargoSummary.totalContainers}</p>
                      </div>
                      <div className="rounded-md bg-white px-2 py-2 border border-slate-100">
                        <p className="text-[10px] text-slate-500">Poids total</p>
                        <p className="font-bold text-slate-900">{cargoSummary.totalPoids.toLocaleString('fr-FR')}</p>
                      </div>
                      <div className="rounded-md bg-white px-2 py-2 border border-slate-100">
                        <p className="text-[10px] text-slate-500">Volume total</p>
                        <p className="font-bold text-slate-900">{cargoSummary.totalVolume.toLocaleString('fr-FR')}</p>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </TabPanel>

            <TabPanel active={tab === 'checklist'}>
              <section className="flex min-h-[420px] flex-col rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <DossierChecklistPanel
                  mode="draft"
                  items={documentationItems}
                  onItemsChange={onDocumentationChange}
                  modeTransport={modeTransportLabel}
                />
              </section>
            </TabPanel>

            <TabPanel active={tab === 'douane'}>
              <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <DossierTabBar className="px-3 pt-2">
                  {(['prededouanement', 'dedouanement', 'regularisation'] as const)
                    .filter((st) => st !== 'regularisation' || showRegularisation)
                    .map((st) => (
                      <DossierTabButton
                        key={st}
                        active={douaneSubTab === st}
                        className="capitalize"
                        onClick={() => setDouaneSubTab(st)}
                      >
                        {st === 'prededouanement' ? 'Prédédouanement' : st === 'dedouanement' ? 'Dédouanement' : 'Régularisation'}
                      </DossierTabButton>
                    ))}
                </DossierTabBar>

                <div className="p-4">
                  {douaneSubTab === 'prededouanement' && (
                    <div className="space-y-1 animate-in fade-in duration-300">
                      {CUSTOMS_CONFIG_FIELD_GROUPS.map((group) =>
                        renderFieldGroup(group, { filterField: customsFieldFilter })
                      )}

                      {isExo && titreExo && (
                        <FormCategorySection title="Exonération — détails">
                          <p className="mb-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">
                            Procédure : {exoProcedure === 'capital' ? 'Kinshasa (OUEST)' : 'Province'}
                            {selectedRegion ? ` — région « ${selectedRegion} »` : ''}
                          </p>
                          <div className={`${FORM_GRID_CLASS} mt-3`}>
                            {exoFields.map((field) => (
                              <FieldInput
                                key={field.key}
                                field={field}
                                value={extraValues[field.key] ?? ''}
                                disabled={disabled}
                                pocOptions={pocOptions}
                                wrapperClassName={fieldGridColClass(field)}
                                onChange={(v) => onExtraChange(field.key, v)}
                              />
                            ))}
                          </div>
                        </FormCategorySection>
                      )}
                    </div>
                  )}

                  {douaneSubTab === 'dedouanement' && (
                    <div className="animate-in fade-in duration-300">
                      {DEDOUANEMENT_FIELD_GROUPS.map((group) =>
                        renderFieldGroup(group, {
                          readValue: (field) => extraValues[field.key] ?? '',
                          writeValue: (field, v) => onExtraChange(field.key, v),
                        })
                      )}
                    </div>
                  )}

                  {douaneSubTab === 'regularisation' && showRegularisation && (
                    <p className="text-sm text-slate-600 animate-in fade-in duration-300">
                      Régularisation pour le type de déclaration « {typeDeclaration} » — renseignez les champs complémentaires dans l&apos;onglet prédédouanement si nécessaire.
                    </p>
                  )}
                </div>
              </section>
            </TabPanel>
            </div>
          </div>
        </div>

      </div>
      {quickAdd && (
        <QuickAddRefModal
          target={quickAdd.target}
          defaultTransportMode={transportLabelForRefs}
          defaultRegion={selectedRegion}
          regionOptions={regionOptions}
          onClose={() => setQuickAdd(null)}
          onSaved={(value) => {
            void reloadReferenceData();
            applyQuickAddValue(quickAdd.target, value, quickAdd.fieldKey);
          }}
        />
      )}

      <FfLinkedSourcesModal
        isOpen={ffSourcesOpen}
        onClose={() => setFfSourcesOpen(false)}
        ffRow={selectedFfRow}
        cotationCode={form.numCotation}
      />
    </div>
  );
}

