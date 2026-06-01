import fs from 'fs';

const t = 'div';
const o = (cls) => `<${t}${cls ? ` className="${cls}"` : ''}>`;
const c = () => `</${t}>`;
const lbl = (cls, text) => `${o(cls)}${text}${c()}`;

const pagePath = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
let page = fs.readFileSync(pagePath, 'utf8');
const start = page.indexOf('{openDossier2ModalOpen && (');
const end = page.indexOf('{openDossierPocModalOpen', start);
let v2 = page.slice(start, end);

const leftStart = v2.indexOf('<div className="space-y-3 rounded border border-slate-200 bg-slate-50 p-3">');
const rightStart = v2.indexOf('<div className="space-y-3 lg:mr-3">');
if (leftStart < 0 || rightStart < 0) {
  console.error('markers', leftStart, rightStart);
  process.exit(1);
}

const rightEnd = v2.indexOf(
  '</div>\n                </motionlessOpenDossier2Placeholder>\n                <motionlessOpenDossier2Placeholder className="mt-4 flex justify-end gap-2">',
  rightStart
);
const rightEndOk = v2.indexOf(
  '</div>\n                </div>\n                <div className="mt-4 flex justify-end gap-2">',
  rightStart
);
if (rightEndOk < 0) {
  console.error('rightEnd fail');
  process.exit(1);
}

const oldRight = v2.slice(rightStart, rightEndOk);

const leftNew = `${o('space-y-3 rounded border border-slate-200 bg-slate-50 p-3')}
                    ${o('')}
                      ${lbl('font-semibold text-slate-700 mb-1', 'Service')}
                      <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={openDossierForm.service || '-'} disabled />
                    ${c()}
                    ${o('')}
                      ${lbl('font-semibold text-slate-700 mb-1', 'Mode de transport')}
                      <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={openDossierForm.transportMode || '-'} disabled />
                    ${c()}
                    ${o('')}
                      ${lbl('font-semibold text-slate-700 mb-1', 'Numero cotation')}
                      <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={openDossierForm.numCotation} disabled />
                    ${c()}
                    ${o('')}
                      ${lbl('font-semibold text-slate-700 mb-1', 'Montant Cotation vente (USD)')}
                      <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={fmt(openDossier2Totals.totalAFacturer)} disabled />
                    ${c()}
                    ${o('')}
                      ${lbl('font-semibold text-slate-700 mb-1', 'Montant Cotation Achat (USD)')}
                      <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={fmt(openDossier2Totals.totalDeboursAchat)} disabled />
                    ${c()}
                    ${o('')}
                      ${lbl('font-semibold text-slate-700 mb-1', 'Montant Cotation marge (USD)')}
                      <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={fmt(openDossier2Totals.marge)} disabled />
                    ${c()}
                  ${c()}`;

const rightNew = `${o('flex min-h-[300px] flex-col rounded border border-slate-200 lg:mr-3')}
                    ${o('flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-2 py-2')}
                      ${o('flex flex-1 gap-1')}
                        <button type="button" onClick={() => setOpenDossier2Tab(0)} className={\`flex-1 rounded px-2 py-1 text-[10px] font-semibold \${openDossier2Tab === 0 ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-white'}\`}>1. Informations générales</button>
                        <button type="button" onClick={() => setOpenDossier2Tab(1)} className={\`flex-1 rounded px-2 py-1 text-[10px] font-semibold \${openDossier2Tab === 1 ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-white'}\`}>2. Informations du dédouanement</button>
                      ${c()}
                      ${o('flex shrink-0 gap-1')}
                        <button type="button" disabled={openDossier2Tab === 0 || !openDossierModalRow} onClick={() => setOpenDossier2Tab(0)} className="inline-flex items-center gap-0.5 rounded border border-slate-300 px-2 py-1 text-[10px] disabled:opacity-40"><ChevronLeft size={12} /> Préc.</button>
                        <button type="button" disabled={openDossier2Tab === 1 || !openDossierModalRow} onClick={() => setOpenDossier2Tab(1)} className="inline-flex items-center gap-0.5 rounded border border-slate-300 px-2 py-1 text-[10px] disabled:opacity-40">Suiv. <ChevronRight size={12} /></button>
                      ${c()}
                    ${c()}
                    ${o('flex-1 overflow-auto p-3')}
                      {openDossier2Tab === 0 ? (
                        ${oldRight}
                      ) : (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {REGULARISATION_FIELDS.map((field) => (
                            <label key={\`ded2-\${field.key}\`} className="block">
                              <span className="mb-1 block font-semibold text-slate-700">{field.label}</span>
                              <input
                                type={field.inputType === 'date' ? 'date' : 'text'}
                                className="w-full rounded border border-slate-300 px-2 py-2"
                                value={openDossier2DedouanementValues[field.key] ?? ''}
                                onChange={(e) => setOpenDossier2DedouanementValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                                disabled={!openDossierModalRow}
                              />
                            </label>
                          ))}
                        </div>
                      )}
                    ${c()}
                  ${c()}`;

v2 = v2.slice(0, leftStart) + leftNew + rightNew + v2.slice(rightEndOk);
page = page.slice(0, start) + v2 + page.slice(end);
fs.writeFileSync(pagePath, page);
console.log('columns patched');
