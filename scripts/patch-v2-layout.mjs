import fs from 'fs';

const pagePath = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
let page = fs.readFileSync(pagePath, 'utf8');
const start = page.indexOf('{openDossier2ModalOpen && (');
const end = page.indexOf('{openDossierPocModalOpen', start);
let v2 = page.slice(start, end);

v2 = v2.replaceAll('setOpenDossierModalOpen(false)', 'setOpenDossier2ModalOpen(false)');
const x = ['</', 'div>'].join('');

// Top: same row dossier + FF
const topMatch = v2.match(
  /            <div className="p-4 space-y-4 text-xs">\n              <div>\n                <div className="font-semibold text-slate-700 mb-1">NUMÉRO DOSSIER<\/div>[\s\S]*?<motionlessOpenDossier2Placeholder>\n                <div className="font-semibold text-slate-700 mb-1">NUMÉRO FICHE FINANCIÈRE<\/div>/
);
if (!topMatch) {
  console.error('top match fail');
  process.exit(1);
}
const topNew = [
  '            <div className="p-4 space-y-4 text-xs">',
  '              <motionlessOpenDossier2Placeholder />',
].join('\n');

const topNewOk = [
  '            <div className="p-4 space-y-4 text-xs">',
  '              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">',
  '                <div>',
  '                  <div className="mb-1 font-semibold text-slate-700">NUMÉRO DOSSIER</div>',
  '                  <input className="w-full rounded border border-slate-300 bg-slate-100 px-2 py-2" value={openDossierGenerating ? \'Génération...\' : (generatedDossierNumber || \'\')} disabled />',
  x,
  '                <div>',
  '                  <motionlessOpenDossier2Placeholder />',
].join('\n');

console.error('abort');
process.exit(1);
