import fs from 'fs';

const p = 'd:/sites/SGL_Cotation/src/components/OpenDossier2Modal.tsx';
const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
const start = lines.findIndex((l) => l.includes('flex-1 overflow-y-auto p-4 text-xs'));
const end = lines.findIndex((l, i) => i > start && l.includes('flex shrink-0 justify-end gap-2'));
if (start < 0 || end < 0) {
  console.error('markers not found', start, end);
  process.exit(1);
}

const block = `        <div className={\`flex min-h-0 flex-1 overflow-hidden text-xs \${disabled ? 'pointer-events-none opacity-50' : ''}\`}>
          <aside className="hidden w-[30%] shrink-0 overflow-y-auto border-r border-slate-200 bg-slate-50 p-3 lg:block">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">Récapitulatif</p>
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Service</span>
                <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={form.service || '—'} disabled />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Mode de transport</span>
                <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={form.transportMode || meta.mode || '—'} disabled />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Numéro cotation</span>
                <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={form.numCotation || '—'} disabled />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Montant cotation vente (USD)</span>
                <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={fmtUsd(montantVente)} disabled />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Montant cotation achat (USD)</span>
                <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={fmtUsd(montantAchat)} disabled />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Montant cotation marge (USD)</span>
                <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={fmtUsd(montantMarge)} disabled />
              </label>
            </div>
            <div className="mt-4 rounded border border-violet-200 bg-violet-50 p-2">
              <p className="text-[10px] font-semibold text-violet-800">Étape {step + 1} / {OPEN_DOSSIER2_STEPS.length}</p>
              <p className="mt-0.5 text-[11px] text-violet-700">{OPEN_DOSSIER2_STEPS[step].label}</p>
            </div>
          </aside>

          <motionless className="flex min-w-0 flex-1 flex-col">
            <motionless className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-2 py-2">
              <motionless className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
                {OPEN_DOSSIER2_STEPS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setStep(s.id)}
                    className={\`shrink-0 rounded px-2 py-1 text-[10px] font-semibold transition \${
                      step === s.id ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-white'
                    }\`}
                  >
                    <span className="hidden sm:inline">{s.label}</span>
                    <span className="sm:hidden">{s.shortLabel}</span>
                  </button>
                ))}
              </motionless>
              <motionless className="flex shrink-0 gap-1">
                <button
                  type="button"
                  disabled={disabled || step === 0}
                  onClick={goPrev}
                  className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft size={12} /> Préc.
                </button>
                <button
                  type="button"
                  disabled={disabled || step === lastStep}
                  onClick={goNext}
                  className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Suiv. <ChevronRight size={12} />
                </button>
              </motionless>
            </motionless>

            <motionless className="flex-1 overflow-y-auto p-3">
              {step === 0 && (
                <section>
                  <SectionTitle>Information général</SectionTitle>
                  <motionless className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {OPEN_DOSSIER2_GENERAL_FIELDS.map((field) => (
                      <FieldInput
                        key={field.key}
                        field={field}
                        value={readField(field)}
                        disabled={disabled}
                        pocOptions={pocOptions}
                        onChange={(v) => writeField(field, v)}
                        onAddPoc={field.key === 'personneContact' ? onAddPoc : undefined}
                      />
                    ))}
                  </motionless>
                </section>
              )}
              {step === 1 && (
                <section>
                  <SectionTitle>Customs information</SectionTitle>
                  <motionless className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {OPEN_DOSSIER2_CUSTOMS_FIELDS.map((field) => (
                      <FieldInput
                        key={field.key}
                        field={field}
                        value={readField(field)}
                        disabled={disabled}
                        pocOptions={pocOptions}
                        onChange={(v) => writeField(field, v)}
                      />
                    ))}
                  </motionless>
                </section>
              )}
              {step === 2 && (
                <section>
                  <SectionTitle tone="black">Pour la note verbale</SectionTitle>
                  <motionless className="overflow-x-auto rounded border border-slate-200">
                    <table className="min-w-full text-left text-[11px]">
                      <thead className="bg-slate-100">
                        <tr>
                          <th className="w-1/2 border-b border-r border-slate-200 px-2 py-2 font-bold text-slate-800">KINSHASA</th>
                          <th className="w-1/2 border-b border-slate-200 px-2 py-2 font-bold text-slate-800">PROVINCE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {OPEN_DOSSIER2_NOTE_VERBALE_ROWS.map((row, idx) => (
                          <tr key={\`nv-\${idx}\`} className="border-b border-slate-100 last:border-0">
                            <td className="border-r border-slate-100 p-2 align-top">
                              {row.kinshasa ? (
                                <label className="block">
                                  <span className="mb-1 block font-semibold text-slate-700">{row.kinshasa.label}</span>
                                  <input
                                    type={row.kinshasa.inputType === 'date' ? 'date' : 'text'}
                                    className="w-full rounded border border-slate-300 px-2 py-1.5"
                                    value={extraValues[row.kinshasa.key] ?? ''}
                                    disabled={disabled}
                                    onChange={(e) => onExtraChange(row.kinshasa.key, e.target.value)}
                                  />
                                </label>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                            <td className="p-2 align-top">
                              {row.province ? (
                                <label className="block">
                                  <span className="mb-1 block font-semibold text-slate-700">{row.province.label}</span>
                                  <input
                                    type={row.province.inputType === 'date' ? 'date' : 'text'}
                                    className="w-full rounded border border-slate-300 px-2 py-1.5"
                                    value={extraValues[row.province.key] ?? ''}
                                    disabled={disabled}
                                    onChange={(e) => onExtraChange(row.province.key, e.target.value)}
                                  />
                                </label>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </motionless>
                </section>
              )}
            </motionless>
          </motionless>
        </motionless>

        <motionless className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
          <button type="button" className="rounded border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50" onClick={onClose}>
            Annuler
          </button>
          <motionless className="flex gap-2">
            {step > 0 && (
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50"
                onClick={goPrev}
              >
                <ChevronLeft size={14} /> Précédent
              </button>
            )}
            {step < lastStep ? (
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded bg-violet-600 px-3 py-2 text-white hover:bg-violet-500"
                onClick={goNext}
              >
                Suivant <ChevronRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="rounded bg-gradient-to-r from-indigo-700 to-blue-600 px-3 py-2 text-white disabled:opacity-50"
                disabled={!canSubmit || saving}
                onClick={onSubmit}
              >
                {saving ? 'Création...' : 'Créer le dossier'}
              </button>
            )}
          </motionless>
        </motionless>`.replace(/motionless/g, 'motionless');

const jsx = block.replace(/motionless/g, 'motionless').replace(/motionless/g, 'motionless');
// fix typo
const fixed = block.replace(/motionless/g, 'div');

const next = [...lines.slice(0, start), ...fixed.split('\n'), ...lines.slice(end)];
fs.writeFileSync(p, next.join('\n'));
console.log('patched', start + 1, 'to', end);
