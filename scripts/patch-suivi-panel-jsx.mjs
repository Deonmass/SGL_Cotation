import fs from 'fs';

const p = 'src/components/SuiviDouanePanel.tsx';
let c = fs.readFileSync(p, 'utf8');
const start = c.indexOf('      <motion.div className="suivi-douane-panel-body">');
const end = c.lastIndexOf('  );\n}');
if (start < 0) {
  const alt = c.indexOf('      <motion.div className="suivi-douane-panel-body">');
  console.error('start not found', alt);
  process.exit(1);
}

const replacement = `      <div className="suivi-douane-panel-body">
        {subTab === 'prededouanement' && (
          <motion.div className="suivi-douane-split">
            <aside className="suivi-douane-split-side">
              <motion.div className="suivi-douane-col-scroll">
                <ConfigSelectors
                  regime={preForm.regime}
                  procedure={preForm.procedure}
                  titreExo={preForm.titreExo}
                  disabled={preConfigLocked}
                  onRegime={(v) => updatePreConfig({ regime: v })}
                  onProcedure={(v) => updatePreConfig({ procedure: v })}
                  onTitreExo={(v) => updatePreConfig({ titreExo: v })}
                />
                <motion.div className="suivi-douane-config-actions">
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
                </motion.div>
              </motion.div>
            </aside>

            <motion.div className="suivi-douane-split-main">
              <motion.div className="suivi-douane-col-scroll">
                {!showPreForm ? (
                  <motion.div className="suivi-douane-form-hidden">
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
                  </motion.div>
                ) : (
                  <motion.div className="suivi-douane-form-block">
                    <motion.div className="suivi-douane-header">
                      <motion.div>
                        <h3 className="suivi-douane-title">{procedureHeading(preForm.procedure)}</h3>
                        <p className="suivi-douane-subtitle">
                          Titre <strong>{titreExoLabel(preForm.titreExo)}</strong> — {preFields.length} donnée
                          {preFields.length > 1 ? 's' : ''}
                        </p>
                      </motion.div>
                    </motion.div>
                    <FieldsTable fields={preFields} values={preForm.values} onChange={setPreValue} />
                    <motion.div className="suivi-douane-save-row">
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
                    </motion.div>
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          </motion.div>
        )}

        {subTab === 'dedouanement' && (
          <motion.div className="suivi-douane-scroll-pane">
            <motion.div className="suivi-douane-col-scroll">
              <motion.div className="suivi-douane-form-block">
                <motion.div className="suivi-douane-header">
                  <motion.div>
                    <h3 className="suivi-douane-title">Régularisation</h3>
                    <p className="suivi-douane-subtitle">Dédouanement — procédure provinciale (modèle Excel)</p>
                  </motion.div>
                </motion.div>
                <FieldsTable fields={REGULARISATION_FIELDS} values={dedForm.values} onChange={setDedValue} />
                <motion.div className="suivi-douane-save-row">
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
                </motion.div>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
`;

// Fix: script used motion.div in template by mistake - use div
const fixed = replacement
  .replaceAll('<motion.div', '<TMP_OPEN')
  .replaceAll('</motion.div>', '</TMP_CLOSE>')
  .replaceAll('<TMP_OPEN', '<div')
  .replaceAll('</TMP_CLOSE>', '</div>');

const before = c.slice(0, start);
const after = c.slice(end);
c = before + fixed + after;
fs.writeFileSync(p, c);
console.log('patched ok');
