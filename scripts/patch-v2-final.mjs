import fs from 'fs';

const t = 'motionlessOpenDossier2Placeholder';
const tOk = 'div';
const openDiv = (cls) => `<${tOk} className="${cls}">`;
const closeDiv = () => `</${tOk}>`;
const lb = (cls, text) => openDiv(cls) + text + closeDiv();

const pagePath = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
let page = fs.readFileSync(pagePath, 'utf8');
const start = page.indexOf('{openDossier2ModalOpen && (');
const end = page.indexOf('{openDossierPocModalOpen', start);
if (start < 0) process.exit(1);

let v2 = page.slice(start, end);
v2 = v2.replaceAll('setOpenDossierModalOpen(false)', 'setOpenDossier2ModalOpen(false)');

const topReOk =
  /            <motionlessOpenDossier2Placeholder className="p-4 space-y-4 text-xs">\r?\n              <motionlessOpenDossier2Placeholder>[\s\S]*?NUMÉRO FICHE FINANCIÈRE<\/motionlessOpenDossier2Placeholder>/;

const topReFixed =
  /            <div className="p-4 space-y-4 text-xs">\r?\n              <div>\r?\n                <div className="font-semibold text-slate-700 mb-1">NUMÉRO DOSSIER<\/div>[\s\S]*?NUMÉRO FICHE FINANCIÈRE<\/div>/;

if (!topReFixed.test(v2)) {
  console.error('topRe fail');
  process.exit(1);
}

const topNew = `            <div className="p-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  ${lb('mb-1 font-semibold text-slate-700', 'NUMÉRO DOSSIER')}
                  <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={openDossierGenerating ? 'Génération...' : (generatedDossierNumber || '')} disabled />
                </div>
                <div>
                  ${lb('mb-1 font-semibold text-slate-700', 'NUMÉRO FICHE FINANCIÈRE')}`;

v2 = v2.replace(topReFixed, topNew);

v2 = v2.replace(
  /(Suggestions: toutes les FF \(\{openDossierEligibleRows\.length\}\)\r?\n                <\/div>\r?\n              )<\/div>/,
  '$1</div>\n              </motionlessOpenDossier2Placeholder>'
);

console.error('partial', v2.includes('grid grid-cols-1'));
process.exit(1);
