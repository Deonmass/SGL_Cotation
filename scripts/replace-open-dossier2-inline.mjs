import fs from 'fs';

const p = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
const start = lines.findIndex((l) => l.includes('{openDossier2ModalOpen && ('));
const end = lines.findIndex((l, i) => i > start && l.trim() === ')}' && lines[i - 1]?.includes('</div>'));
// find the closing )} after open dossier 2 block - line 4825 was `      )}`
let endIdx = -1;
let depth = 0;
for (let i = start; i < lines.length; i++) {
  if (lines[i].includes('{openDossier2ModalOpen')) depth = 1;
  if (depth && lines[i].trim() === ')}' && i > start + 5) {
    endIdx = i;
    break;
  }
}
if (start < 0 || endIdx < 0) {
  console.error('not found', start, endIdx);
  process.exit(1);
}

const replacement = `      {openDossier2ModalOpen && (
        <OpenDossier2Modal
          generatingNumber={openDossierGenerating}
          dossierNumber={generatedDossierNumber}
          ffInput={openDossierFfInput}
          ffLoading={openDossierEligibleLoading}
          ffSuggestionsOpen={openDossierSuggestionsOpen}
          ffSuggestions={openDossierFilteredSuggestions}
          eligibleCount={openDossierEligibleRows.length}
          hasSelectedFf={Boolean(openDossierModalRow)}
          meta={openDossier2Meta}
          form={{
            dateOuverture: openDossierForm.dateOuverture,
            dateDebutEstime: openDossierForm.dateDebutEstime,
            eta: openDossierForm.eta,
            ata: openDossierForm.ata,
            transportMode: openDossierForm.transportMode,
            scopeOfWork: openDossierForm.scopeOfWork,
            volume: openDossierForm.volume,
            client: openDossierForm.client,
            personneContact: openDossierForm.personneContact,
            numCotation: openDossierForm.numCotation,
            service: openDossierForm.service,
          }}
          extraValues={openDossier2ExtraValues}
          montantVente={openDossier2Totals.totalAFacturer}
          montantAchat={openDossier2Totals.totalDeboursAchat}
          montantMarge={openDossier2Totals.marge}
          pocOptions={openDossierPocOptions}
          saving={savingDossier}
          canSubmit={isOpenDossier2FormValid()}
          serviceBadgeClass={serviceBadgeClass}
          onClose={resetOpenDossier2Modal}
          onMetaChange={(patch) => setOpenDossier2Meta((prev) => ({ ...prev, ...patch }))}
          onFfInputChange={(value) => {
            setOpenDossierFfInput(value);
            setOpenDossierSuggestionsOpen(true);
            if (!value.trim()) {
              setOpenDossierModalRow(null);
              setGeneratedDossierNumber('');
            }
          }}
          onFfFocus={() => setOpenDossierSuggestionsOpen(true)}
          onSelectFf={(row) => {
            setOpenDossierFfInput(String(row.code || '').trim());
            void openDossierFromFinancialSheet(row as typeof openDossierModalRow & object, 'v2');
          }}
          onFormChange={(patch) => setOpenDossierForm((prev) => ({ ...prev, ...patch }))}
          onExtraChange={(key, value) => setOpenDossier2ExtraValues((prev) => ({ ...prev, [key]: value }))}
          onAddPoc={() => void openOpenDossierPocModal()}
          onSubmit={() => void saveOpenedDossier()}
        />
      )}`.split('\n');

const next = [...lines.slice(0, start), ...replacement, ...lines.slice(endIdx + 1)];
fs.writeFileSync(p, next.join('\n'));
console.log('replaced lines', start + 1, 'to', endIdx + 1);
