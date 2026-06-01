import fs from 'fs';

const p = 'd:/sites/SGL_Cotation/src/components/OpenDossier2Modal.tsx';
let s = fs.readFileSync(p, 'utf8');

s = s.replace(
  `    <div className="fixed inset-0 z-[171] flex items-center justify-center bg-black/45 p-4">
      <motionless className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl">`,
  `    <motionless className="fixed inset-0 z-[171] flex flex-col bg-white">
      <motionless className="flex h-full w-full flex-col overflow-hidden">`
);
s = s.replace(
  `    <motionless className="fixed inset-0 z-[171] flex items-center justify-center bg-black/45 p-4">
      <motionless className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl">`,
  `    <motionless className="fixed inset-0 z-[171] flex flex-col bg-white">
      <motionless className="flex h-full w-full flex-col overflow-hidden">`
);
// normalize any motionless typos from editor
s = s.replace(/motionless/g, 'div');

const dupFooter = `        <motionless className="flex shrink-0 justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3">
          <button type="button" className="rounded border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50" onClick={onClose}>Annuler</button>
          <button type="button" className="rounded bg-gradient-to-r from-indigo-700 to-blue-600 px-3 py-2 text-white disabled:opacity-50" disabled={!canSubmit || saving} onClick={onSubmit}>{saving ? 'Création...' : 'Créer le dossier'}</button>
        </motionless>`.replace(/motionless/g, 'motionless');

if (s.includes(dupFooter.replace(/motionless/g, 'div'))) {
  s = s.replace(dupFooter.replace(/motionless/g, 'motionless'), '');
  console.log('removed duplicate footer');
}

const oldFooter = `        <motionless className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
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
        </motionless>`;

const newFooter = `        <motionless className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
          <button type="button" className="rounded border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50" onClick={onClose}>
            Annuler
          </button>
          {step === lastStep && (
            <button
              type="button"
              className="rounded bg-gradient-to-r from-indigo-700 to-blue-600 px-3 py-2 text-white disabled:opacity-50"
              disabled={!canSubmit || saving}
              onClick={onSubmit}
            >
              {saving ? 'Création...' : 'Créer le dossier'}
            </button>
          )}
        </motionless>`;

const oldDiv = oldFooter.replace(/motionless/g, 'motionless');
const newDiv = newFooter.replace(/motionless/g, 'motionless');
// use div
const oldD = oldFooter.replace(/motionless/g, 'div');
const newD = newFooter.replace(/motionless/g, 'motionless');

if (s.includes(oldFooter.replace(/motionless/g, 'motionless'))) {
  s = s.replace(oldFooter.replace(/motionless/g, 'motionless'), newFooter.replace(/motionless/g, 'motionless'));
  console.log('simplified footer');
}

fs.writeFileSync(p, s);
console.log('done');
