import { useEffect, useMemo, useState } from 'react';
import { Loader2, Pencil, Save } from 'lucide-react';
import Swal from 'sweetalert2';
import {
  REGIME_OPTIONS,
  PROCEDURE_OPTIONS,
  TITRE_EXO_OPTIONS,
  REGULARISATION_FIELDS,
  defaultPrededouanement,
  defaultDedouanement,
  defaultRegularisation,
  fieldsFillProgressPercent,
  getPrededouanementFields,
  parseSuiviDouane,
  type ProcedureType,
  type RegimeImportation,
  type SuiviDouaneDedouanementData,
  type SuiviDouanePrededouanementData,
  type SuiviDouaneRegularisationData,
  type SuiviDouaneStored,
  type TitreExo,
} from '../data/suiviDouaneFields';
import { supabase } from '../services/supabase';
import { DossierTabBar, DossierTabButton } from './DossierTabs';
import './SuiviDouanePanel.css';

type DouaneSubTab = 'prededouanement' | 'dedouanement' | 'regularisation';

type Props = {
  dossierId: number;
  suiviDouaneRaw: unknown;
  onSaved?: () => void | Promise<void>;
  onPersist?: (dossierId: number, payload: SuiviDouaneStored) => Promise<void>;
};

function procedureHeading(procedure: ProcedureType): string {
  return procedure === 'capital' ? 'Prédédouanement — Direction générale' : 'Prédédouanement — Provincial';
}

function titreExoLabel(titre: TitreExo): string {
  return TITRE_EXO_OPTIONS.find((o) => o.value === titre)?.label ?? titre;
}

function badgeTone(percent: number): string {
  if (percent >= 100) return 'suivi-douane-tab-badge--high';
  if (percent >= 50) return 'suivi-douane-tab-badge--mid';
  return 'suivi-douane-tab-badge--low';
}

function progressFillTone(percent: number): string {
  if (percent >= 100) return 'suivi-douane-progress-fill suivi-douane-progress-fill--complete';
  if (percent >= 50) return 'suivi-douane-progress-fill suivi-douane-progress-fill--mid';
  return 'suivi-douane-progress-fill';
}

function TabBadge({ percent }: { percent: number }) {
  return <span className={`suivi-douane-tab-badge ${badgeTone(percent)}`}>{percent}%</span>;
}

function FillProgressBar({ percent }: { percent: number }) {
  return (
    <div className="suivi-douane-progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <div className="suivi-douane-progress-meta">
        <span>Progression des données</span>
        <span>{percent}%</span>
      </div>
      <div className="suivi-douane-progress-track">
        <div className={progressFillTone(percent)} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}>
          <span className="suivi-douane-progress-shine" aria-hidden />
        </div>
      </div>
    </div>
  );
}

function FieldsTable({
  fields,
  values,
  onChange,
  disabled,
}: {
  fields: Array<{ key: string; label: string; inputType: 'text' | 'date' }>;
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  disabled?: boolean;
}) {
  if (fields.length === 0) {
    return <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>Aucun champ pour cette combinaison.</p>;
  }
  return (
    <div className="suivi-douane-table-wrap">
      <table className="suivi-douane-table">
        <thead>
          <tr>
            <th style={{ width: '45%' }}>Donnée</th>
            <th>Valeur</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field) => (
            <tr key={field.key}>
              <td>{field.label}</td>
              <td>
                <input
                  type={field.inputType === 'date' ? 'date' : 'text'}
                  className="suivi-douane-input"
                  value={values[field.key] ?? ''}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  disabled={disabled}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConfigSelectors({
  regime,
  procedure,
  titreExo,
  onRegime,
  onProcedure,
  onTitreExo,
  disabled,
}: {
  regime: RegimeImportation;
  procedure: ProcedureType;
  titreExo: TitreExo;
  onRegime: (v: RegimeImportation) => void;
  onProcedure: (v: ProcedureType) => void;
  onTitreExo: (v: TitreExo) => void;
  disabled?: boolean;
}) {
  return (
    <div className="suivi-douane-selectors">
      <label>
        <span className="suivi-douane-label">Régime d&apos;importation</span>
        <select
          className="suivi-douane-select"
          value={regime}
          onChange={(e) => onRegime(e.target.value as RegimeImportation)}
          disabled={disabled}
        >
          {REGIME_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="suivi-douane-label">Type de procédure</span>
        <select
          className="suivi-douane-select"
          value={procedure}
          onChange={(e) => onProcedure(e.target.value as ProcedureType)}
          disabled={disabled}
        >
          {PROCEDURE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="suivi-douane-label">Titre d&apos;exo</span>
        <select
          className="suivi-douane-select"
          value={titreExo}
          onChange={(e) => onTitreExo(e.target.value as TitreExo)}
          disabled={disabled || regime === 'fulltax'}
        >
          {TITRE_EXO_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

async function defaultPersist(dossierId: number, payload: SuiviDouaneStored) {
  const { error } = await supabase
    .from('dossier')
    .update({ suivi_douane: JSON.stringify(payload) })
    .eq('ID', dossierId);
  if (error) throw error;
}

export default function SuiviDouanePanel({ dossierId, suiviDouaneRaw, onSaved, onPersist }: Props) {
  const [subTab, setSubTab] = useState<DouaneSubTab>('prededouanement');
  const [preForm, setPreForm] = useState<SuiviDouanePrededouanementData>(() => defaultPrededouanement());
  const [dedForm, setDedForm] = useState<SuiviDouaneDedouanementData>(() => defaultDedouanement());
  const [regForm, setRegForm] = useState<SuiviDouaneRegularisationData>(() => defaultRegularisation());
  const [savedPreConfig, setSavedPreConfig] = useState<Pick<
    SuiviDouanePrededouanementData,
    'regime' | 'procedure' | 'titreExo'
  > | null>(null);
  const [preConfigEditing, setPreConfigEditing] = useState(false);
  const [preValuesDirty, setPreValuesDirty] = useState(false);
  const [dedValuesDirty, setDedValuesDirty] = useState(false);
  const [regValuesDirty, setRegValuesDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingPreConfig, setSavingPreConfig] = useState(false);

  useEffect(() => {
    const parsed = parseSuiviDouane(suiviDouaneRaw);
    const pre = parsed.prededouanement ?? defaultPrededouanement();
    const ded = parsed.dedouanement ?? defaultDedouanement();
    const reg = parsed.regularisation ?? defaultRegularisation();
    setPreForm(pre);
    setDedForm(ded);
    setRegForm(reg);
    setPreValuesDirty(false);
    setDedValuesDirty(false);
    setRegValuesDirty(false);
    setPreConfigEditing(!pre.configSaved);
    if (pre.configSaved) {
      setSavedPreConfig({ regime: pre.regime, procedure: pre.procedure, titreExo: pre.titreExo });
    } else {
      setSavedPreConfig(null);
    }
  }, [dossierId, suiviDouaneRaw]);

  const preFields = useMemo(
    () => getPrededouanementFields(preForm.procedure, preForm.titreExo),
    [preForm.procedure, preForm.titreExo]
  );

  const preConfigDirty = useMemo(() => {
    if (!savedPreConfig) return true;
    return (
      preForm.regime !== savedPreConfig.regime ||
      preForm.procedure !== savedPreConfig.procedure ||
      preForm.titreExo !== savedPreConfig.titreExo
    );
  }, [preForm.regime, preForm.procedure, preForm.titreExo, savedPreConfig]);

  const preConfigLocked = preForm.configSaved && !preConfigEditing && !preConfigDirty;
  const showPreForm = preForm.configSaved && !preConfigDirty && preForm.regime === 'exo';

  const preProgress = useMemo(() => {
    if (preForm.regime !== 'exo' || !preForm.configSaved || preFields.length === 0) return 0;
    return fieldsFillProgressPercent(preFields, preForm.values);
  }, [preForm.regime, preForm.configSaved, preFields, preForm.values]);

  const dedProgress = useMemo(
    () => fieldsFillProgressPercent([], dedForm.values),
    [dedForm.values]
  );

  const regProgress = useMemo(
    () => fieldsFillProgressPercent(REGULARISATION_FIELDS, regForm.values),
    [regForm.values]
  );

  const persistAll = async (patch: Partial<SuiviDouaneStored>) => {
    const payload: SuiviDouaneStored = {
      prededouanement: patch.prededouanement ?? preForm,
      dedouanement: patch.dedouanement ?? dedForm,
      regularisation: patch.regularisation ?? regForm,
    };
    await (onPersist ?? defaultPersist)(dossierId, payload);
    await onSaved?.();
  };

  const handleError = async (err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    const missingColumn = /suivi_douane|PGRST204|column/i.test(msg);
    await Swal.fire({
      icon: 'error',
      title: 'Enregistrement impossible',
      text: missingColumn
        ? 'La colonne suivi_douane n’existe pas encore sur la table dossier. Exécutez la migration database/017_add_suivi_douane_to_dossier.sql.'
        : msg,
    });
  };

  const handleSavePreConfig = async () => {
    setSavingPreConfig(true);
    try {
      const next: SuiviDouanePrededouanementData = {
        ...preForm,
        configSaved: true,
        values: preConfigDirty ? {} : preForm.values,
      };
      setPreForm(next);
      setSavedPreConfig({ regime: next.regime, procedure: next.procedure, titreExo: next.titreExo });
      setPreConfigEditing(false);
      setPreValuesDirty(false);
      await persistAll({ prededouanement: next });
      await Swal.fire({
        icon: 'success',
        title: 'Configuration enregistrée',
        text: 'Le formulaire de prédédouanement est maintenant disponible.',
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      await handleError(err);
    } finally {
      setSavingPreConfig(false);
    }
  };

  const handleSavePreValues = async () => {
    setSaving(true);
    try {
      await persistAll({ prededouanement: preForm });
      setPreValuesDirty(false);
      await Swal.fire({
        icon: 'success',
        title: 'Enregistré',
        text: 'Prédédouanement mis à jour.',
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      await handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDedValues = async () => {
    setSaving(true);
    try {
      await persistAll({ dedouanement: dedForm });
      setDedValuesDirty(false);
      await Swal.fire({
        icon: 'success',
        title: 'Enregistré',
        text: 'Dédouanement mis à jour.',
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      await handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRegValues = async () => {
    setSaving(true);
    try {
      await persistAll({ regularisation: regForm });
      setRegValuesDirty(false);
      await Swal.fire({
        icon: 'success',
        title: 'Enregistré',
        text: 'Régularisation mise à jour.',
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      await handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const updatePreConfig = (patch: Partial<SuiviDouanePrededouanementData>) => {
    setPreForm((prev) => {
      const next = { ...prev, ...patch };
      const dirty =
        savedPreConfig &&
        (next.regime !== savedPreConfig.regime ||
          next.procedure !== savedPreConfig.procedure ||
          next.titreExo !== savedPreConfig.titreExo);
      return {
        ...next,
        configSaved: dirty ? false : prev.configSaved,
      };
    });
  };

  const setPreValue = (key: string, value: string) => {
    setPreForm((prev) => ({
      ...prev,
      values: { ...prev.values, [key]: value },
    }));
    setPreValuesDirty(true);
  };

  const setDedValue = (key: string, value: string) => {
    setDedForm((prev) => ({
      ...prev,
      values: { ...prev.values, [key]: value },
    }));
    setDedValuesDirty(true);
  };

  const setRegValue = (key: string, value: string) => {
    setRegForm((prev) => ({
      ...prev,
      values: { ...prev.values, [key]: value },
    }));
    setRegValuesDirty(true);
  };

  return (
    <div className="suivi-douane-panel">
      <DossierTabBar className="px-3 pt-2">
        <DossierTabButton active={subTab === 'prededouanement'} onClick={() => setSubTab('prededouanement')}>
          <span className="inline-flex items-center gap-2">
            Prédédouanement
            <TabBadge percent={preProgress} />
          </span>
        </DossierTabButton>
        <DossierTabButton active={subTab === 'dedouanement'} onClick={() => setSubTab('dedouanement')}>
          <span className="inline-flex items-center gap-2">
            Dédouanement
            <TabBadge percent={dedProgress} />
          </span>
        </DossierTabButton>
        <DossierTabButton active={subTab === 'regularisation'} onClick={() => setSubTab('regularisation')}>
          <span className="inline-flex items-center gap-2">
            Régularisation
            <TabBadge percent={regProgress} />
          </span>
        </DossierTabButton>
      </DossierTabBar>

      <div className="suivi-douane-panel-body">
        {subTab === 'prededouanement' && (
          <div className="suivi-douane-split">
            <aside className="suivi-douane-split-side">
              <div className="suivi-douane-col-scroll">
                <ConfigSelectors
                  regime={preForm.regime}
                  procedure={preForm.procedure}
                  titreExo={preForm.titreExo}
                  disabled={preConfigLocked}
                  onRegime={(v) => updatePreConfig({ regime: v })}
                  onProcedure={(v) => updatePreConfig({ procedure: v })}
                  onTitreExo={(v) => updatePreConfig({ titreExo: v })}
                />
                <div className="suivi-douane-config-actions">
                  {preConfigLocked ? (
                    <button
                      type="button"
                      className="suivi-douane-btn-secondary"
                      onClick={() => setPreConfigEditing(true)}
                    >
                      <Pencil size={14} />
                      Modifier
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="suivi-douane-btn-primary"
                      onClick={() => void handleSavePreConfig()}
                      disabled={savingPreConfig}
                    >
                      {savingPreConfig ? <Loader2 size={14} className="suivi-douane-spin" /> : <Save size={14} />}
                      Enregistrer la configuration
                    </button>
                  )}
                </div>
              </div>
            </aside>

            <div className="suivi-douane-split-main">
              <div className="suivi-douane-col-scroll">
                {!showPreForm ? (
                  <div className="suivi-douane-form-hidden">
                    {preForm.regime === 'fulltax' ? (
                      <p style={{ margin: 0 }}>
                        Le modèle ne prévoit pas de formulaire détaillé en régime <strong>Fulltax</strong>.
                      </p>
                    ) : (
                      <p style={{ margin: 0 }}>
                        Enregistrez la configuration (régime, procédure, titre d&apos;exo) pour afficher le
                        formulaire de prédédouanement.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="suivi-douane-form-block">
                    <div className="suivi-douane-header">
                      <div>
                        <h3 className="suivi-douane-title">{procedureHeading(preForm.procedure)}</h3>
                        <p className="suivi-douane-subtitle">
                          Titre <strong>{titreExoLabel(preForm.titreExo)}</strong> — {preFields.length} donnée
                          {preFields.length > 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                    <FieldsTable fields={preFields} values={preForm.values} onChange={setPreValue} />
                    <div className="suivi-douane-save-row">
                      <FillProgressBar percent={preProgress} />
                      <button
                        type="button"
                        className="suivi-douane-btn-primary"
                        style={{ alignSelf: 'flex-end' }}
                        onClick={() => void handleSavePreValues()}
                        disabled={saving || !preValuesDirty}
                      >
                        {saving ? <Loader2 size={14} className="suivi-douane-spin" /> : <Save size={14} />}
                        Enregistrer
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {subTab === 'dedouanement' && (
          <div className="suivi-douane-scroll-pane">
            <div className="suivi-douane-col-scroll">
              <div className="suivi-douane-form-block">
                <div className="suivi-douane-header">
                  <div>
                    <h3 className="suivi-douane-title">Dédouanement</h3>
                    <p className="suivi-douane-subtitle">Saisie des données de dédouanement</p>
                  </div>
                </div>
                <FieldsTable fields={[]} values={dedForm.values} onChange={setDedValue} />
                <div className="suivi-douane-save-row">
                  <FillProgressBar percent={dedProgress} />
                  <button
                    type="button"
                    className="suivi-douane-btn-primary"
                    style={{ alignSelf: 'flex-end' }}
                    onClick={() => void handleSaveDedValues()}
                    disabled={saving || !dedValuesDirty}
                  >
                    {saving ? <Loader2 size={14} className="suivi-douane-spin" /> : <Save size={14} />}
                    Enregistrer
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {subTab === 'regularisation' && (
          <div className="suivi-douane-scroll-pane">
            <div className="suivi-douane-col-scroll">
              <div className="suivi-douane-form-block">
                <div className="suivi-douane-header">
                  <div>
                    <h3 className="suivi-douane-title">Régularisation</h3>
                    <p className="suivi-douane-subtitle">Procédure provinciale (modèle Excel)</p>
                  </div>
                </div>
                <FieldsTable fields={REGULARISATION_FIELDS} values={regForm.values} onChange={setRegValue} />
                <div className="suivi-douane-save-row">
                  <FillProgressBar percent={regProgress} />
                  <button
                    type="button"
                    className="suivi-douane-btn-primary"
                    style={{ alignSelf: 'flex-end' }}
                    onClick={() => void handleSaveRegValues()}
                    disabled={saving || !regValuesDirty}
                  >
                    {saving ? <Loader2 size={14} className="suivi-douane-spin" /> : <Save size={14} />}
                    Enregistrer
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
