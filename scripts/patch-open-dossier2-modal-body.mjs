import fs from 'fs';

const p = 'd:/sites/SGL_Cotation/src/components/OpenDossier2Modal.tsx';
const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
const head = lines.slice(0, 269).join('\n');

const body = `  return (
    <motionless className="fixed inset-0 z-[171] flex items-center justify-center bg-black/45 p-4">
      <motionless className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl">
        <motionless className="shrink-0 border-b border-slate-200 bg-white">
          <motionless className="flex items-center justify-between px-4 py-3">
            <motionless className="text-sm font-semibold text-slate-900">Ouvrir le dossier 2</motionless>
            <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100">
              <X size={16} />
            </button>
          </motionless>
          <motionless className="space-y-3 px-4 pb-3 text-xs">
            <motionless className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <motionless>
                <motionless className="mb-1 font-semibold text-slate-700">NUMÉRO DOSSIER</motionless>
                <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={generatingNumber ? 'Génération...' : dossierNumber} disabled />
              </motionless>
              <motionless>
                <motionless className="mb-1 font-semibold text-slate-700">NUMÉRO FICHE FINANCIÈRE</motionless>
                <motionless className="relative">
                  <input className="w-full rounded border border-slate-300 px-2 py-2" value={ffInput} placeholder={ffLoading ? 'Chargement des FF...' : 'Saisir ou choisir une fiche financière'} onFocus={onFfFocus} onChange={(e) => onFfInputChange(e.target.value)} />
                  {ffSuggestionsOpen && (
                    <motionless className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
                      {ffSuggestions.length === 0 ? (
                        <motionless className="px-2 py-2 text-[11px] text-slate-500">Aucune fiche trouvée.</motionless>
                      ) : (
                        ffSuggestions.map((row) => (
                          <button key={\`ff2-suggest-\${row.id}\`} type="button" className="w-full rounded-md border border-transparent px-2 py-2 text-left transition hover:border-slate-200 hover:bg-slate-50" onMouseDown={(e) => e.preventDefault()} onClick={() => onSelectFf(row)}>
                            <motionless className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-indigo-700">{String(row.code || '-')}</span>
                              <span className={\`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold \${serviceBadgeClass(row.service_vendu)}\`}>{String(row.service_vendu || '-')}</span>
                            </motionless>
                            <motionless className="mt-1 text-[11px] text-slate-700">{String(row.client || '-')}</motionless>
                          </button>
                        ))
                      )}
                    </motionless>
                  )}
                </motionless>
                <motionless className="mt-1 text-[10px] text-slate-500">Suggestions: toutes les FF ({eligibleCount})</motionless>
              </motionless>
            </motionless>
            <motionless className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <SegmentGroup label="MOV" options={MOV_OPTIONS} value={meta.mov} onChange={(v) => onMetaChange({ mov: v })} />
              <motionless>
                <motionless className="mb-1 text-[10px] font-bold uppercase text-slate-500">CLIENT</motionless>
                <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={form.client || '—'} disabled />
              </motionless>
              <SegmentGroup label="MODE" options={MODE_OPTIONS} value={meta.mode} onChange={(v) => onMetaChange({ mode: v })} />
            </motionless>
            <motionless className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 md:grid-cols-5">
              <motionless><motionless className="text-[10px] text-slate-500">Service</motionless><motionless className="truncate font-semibold text-slate-800">{form.service || '—'}</motionless></motionless>
              <motionless><motionless className="text-[10px] text-slate-500">Transport</motionless><motionless className="truncate font-semibold text-slate-800">{form.transportMode || '—'}</motionless></motionless>
              <motionless><motionless className="text-[10px] text-slate-500">Cotation</motionless><motionless className="truncate font-semibold text-slate-800">{form.numCotation || '—'}</motionless></motionless>
              <motionless><motionless className="text-[10px] text-slate-500">Vente (USD)</motionless><motionless className="font-semibold text-emerald-700">{fmtUsd(montantVente)}</motionless></motionless>
              <motionless><motionless className="text-[10px] text-slate-500">Marge (USD)</motionless><motionless className="font-semibold text-indigo-700">{fmtUsd(montantMarge)}</motionless></motionless>
            </motionless>
            {!hasSelectedFf && <motionless className="rounded border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800">Sélectionnez une fiche financière pour déverrouiller la saisie.</motionless>}
          </motionless>
        </motionless>
        <motionless className={\`flex-1 overflow-y-auto p-4 text-xs \${disabled ? 'pointer-events-none opacity-50' : ''}\`}>
          <section className="mb-6">
            <SectionTitle>Information général</SectionTitle>
            <motionless className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {OPEN_DOSSIER2_GENERAL_FIELDS.map((field) => (
                <FieldInput key={field.key} field={field} value={readField(field)} disabled={disabled} pocOptions={pocOptions} onChange={(v) => writeField(field, v)} onAddPoc={field.key === 'personneContact' ? onAddPoc : undefined} />
              ))}
            </motionless>
          </section>
          <section className="mb-6">
            <SectionTitle>Customs information</SectionTitle>
            <motionless className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {OPEN_DOSSIER2_CUSTOMS_FIELDS.map((field) => (
                <FieldInput key={field.key} field={field} value={readField(field)} disabled={disabled} pocOptions={pocOptions} onChange={(v) => writeField(field, v)} />
              ))}
            </motionless>
          </section>
          <section className="mb-2">
            <SectionTitle tone="black">Pour la note verbale</SectionTitle>
            <motionless className="overflow-x-auto rounded border border-slate-200">
              <table className="min-w-full text-left text-[11px]">
                <thead className="bg-slate-100"><tr><th className="w-1/2 border-b border-r border-slate-200 px-2 py-2 font-bold">KINSHASA</th><th className="w-1/2 border-b border-slate-200 px-2 py-2 font-bold">PROVINCE</th></tr></thead>
                <tbody>
                  {OPEN_DOSSIER2_NOTE_VERBALE_ROWS.map((row, idx) => (
                    <tr key={\`nv-\${idx}\`} className="border-b border-slate-100">
                      <td className="border-r border-slate-100 p-2 align-top">
                        {row.kinshasa ? (
                          <label className="block"><span className="mb-1 block font-semibold text-slate-700">{row.kinshasa.label}</span>
                            <input type={row.kinshasa.inputType === 'date' ? 'date' : 'text'} className="w-full rounded border border-slate-300 px-2 py-1.5" value={extraValues[row.kinshasa.key] ?? ''} disabled={disabled} onChange={(e) => onExtraChange(row.kinshasa.key, e.target.value)} />
                          </label>
                        ) : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="p-2 align-top">
                        {row.province ? (
                          <label className="block"><span className="mb-1 block font-semibold text-slate-700">{row.province.label}</span>
                            <input type={row.province.inputType === 'date' ? 'date' : 'text'} className="w-full rounded border border-slate-300 px-2 py-1.5" value={extraValues[row.province.key] ?? ''} disabled={disabled} onChange={(e) => onExtraChange(row.province.key, e.target.value)} />
                          </label>
                        ) : <span className="text-slate-300">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motionless>
          </section>
        </motionless>
        <motionless className="flex shrink-0 justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3">
          <button type="button" className="rounded border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50" onClick={onClose}>Annuler</button>
          <button type="button" className="rounded bg-gradient-to-r from-indigo-700 to-blue-600 px-3 py-2 text-white disabled:opacity-50" disabled={!canSubmit || saving} onClick={onSubmit}>{saving ? 'Création...' : 'Créer le dossier'}</button>
        </motionless>
      </motionless>
    </motionless>
  );
}`;

const jsx = body.replace(/motionless/g, 'motionless').replace(/motionless/g, 'div');
fs.writeFileSync(p, `${head}\n${jsx}\n`);
