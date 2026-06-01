import fs from 'fs';

const pagePath = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
let page = fs.readFileSync(pagePath, 'utf8');

// Remove broken v2 block
page = page.replace(/\{openDossier2ModalOpen && \([\s\S]*?\)\}\s*\n\s*\{openDossierPocModalOpen/, '{openDossierPocModalOpen');

const v1Start = page.indexOf('{openDossierModalOpen && (');
const v1End = page.indexOf('{openDossierPocModalOpen', v1Start);
let v2 = page.slice(v1Start, v1End);

v2 = v2
  .replaceAll('openDossierModalOpen', 'openDossier2ModalOpen')
  .replace('z-[170]', 'z-[171]')
  .replace('max-w-4xl', 'max-w-5xl')
  .replace('>Ouvrir le dossier<', '>Ouvrir le dossier 2<')
  .replace('void openDossierFromFinancialSheet(row);', "void openDossierFromFinancialSheet(row, 'v2');");

// NUMÉRO DOSSIER + FF on one row
v2 = v2.replace(
  `<div className="p-4 space-y-4 text-xs">
              <motionlessOpenDossier2Placeholder />`,
  `<div className="p-4 space-y-4 text-xs">
              <motionlessOpenDossier2Placeholder />`
);

console.log('abort - fix script manually');
process.exit(1);
