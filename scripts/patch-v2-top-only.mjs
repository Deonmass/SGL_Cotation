import fs from 'fs';

const pagePath = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
let page = fs.readFileSync(pagePath, 'utf8');
const start = page.indexOf('{openDossier2ModalOpen && (');
const end = page.indexOf('{openDossierPocModalOpen', start);
let v2 = page.slice(start, end);

v2 = v2.replaceAll('setOpenDossierModalOpen(false)', 'setOpenDossier2ModalOpen(false)');

const topReOk =
  /            <div className="p-4 space-y-4 text-xs">\r?\n              <div>\r?\n                <div className="font-semibold text-slate-700 mb-1">NUMÉRO DOSSIER<\/div>[\s\S]*?NUMÉRO FICHE FINANCIÈRE<\/div>/;

if (!topReOk.test(v2)) {
  console.error('topRe fail');
  process.exit(1);
}

const topNew = `            <div className="p-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <div className="mb-1 font-semibold text-slate-700">NUMÉRO DOSSIER</div>
                  <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={openDossierGenerating ? 'Génération...' : (generatedDossierNumber || '')} disabled />
                </div>
                <div>
                  <div className="mb-1 font-semibold text-slate-700">NUMÉRO FICHE FINANCIÈRE</div>`;

v2 = v2.replace(topReOk, topNew);
v2 = v2.replace(
  /(Suggestions: toutes les FF \(\{openDossierEligibleRows\.length\}\)\r?\n                <\/div>\r?\n              )<\/div>/,
  '$1</div>\n              </div>'
);

page = page.slice(0, start) + v2 + page.slice(end);
fs.writeFileSync(pagePath, page);
console.log('top grid patched');
