import fs from 'fs';

const pagePath = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
let page = fs.readFileSync(pagePath, 'utf8');

page = page.replace(/\{openDossier2ModalOpen[\s\S]*?\{openDossierPocModalOpen/, '{openDossierPocModalOpen');

const s = page.indexOf('{openDossierModalOpen && (');
const e = page.indexOf('{openDossierPocModalOpen', s);
if (s < 0 || e < 0) {
  console.error('markers missing');
  process.exit(1);
}

let v2 = page.slice(s, e);
v2 = v2
  .replaceAll('openDossierModalOpen', 'openDossier2ModalOpen')
  .replace('z-[170]', 'z-[171]')
  .replace('max-w-4xl', 'max-w-5xl')
  .replace('>Ouvrir le dossier<', '>Ouvrir le dossier 2<')
  .replace('void openDossierFromFinancialSheet(row);', "void openDossierFromFinancialSheet(row, 'v2');");

page = page.slice(0, e) + v2 + page.slice(e);
fs.writeFileSync(pagePath, page);
console.log('inserted', v2.length);
