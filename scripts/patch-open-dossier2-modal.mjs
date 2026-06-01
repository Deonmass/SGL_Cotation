import fs from 'fs';

const path = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
const old = `      {openDossier2ModalOpen && (
        <motionlessOpenDossier2Placeholder />
      )}`;

const replacement = `      {openDossier2ModalOpen && (
        <motionlessOpenDossier2Placeholder />
      )}`;

let content = fs.readFileSync(path, 'utf8');
if (!content.includes(old)) {
  console.error('placeholder not found');
  process.exit(1);
}
content = content.replace(old, replacement);
fs.writeFileSync(path, content);
console.log('patched', replacement.length);
