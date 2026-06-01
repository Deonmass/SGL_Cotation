import fs from 'fs';

const p = 'SGL_ORIS/src/components/DossierDetailModal.tsx';
let c = fs.readFileSync(p, 'utf8');

const start = c.indexOf("{activeTab === 'suivi-douane' && (");
const end = c.indexOf("{activeTab === 'debours' && (", start);
if (start < 0 || end < 0) {
  console.error('markers not found', start, end);
  process.exit(1);
}

const replacement = `{activeTab === 'suivi-douane' && dossierData?.ID && (
                        <div style={{ padding: '16px 20px' }}>
                          <SuiviDouanePanel
                            dossierId={dossierData.ID}
                            suiviDouaneRaw={dossierData.suivi_douane}
                            onSaved={async () => {
                              const { data } = await supabase
                                .from('dossier')
                                .select('*')
                                .eq('ID', dossierData.ID)
                                .maybeSingle();
                              if (data) setDossierData(data as DossierData);
                            }}
                          />
                        </div>
                      )}

                      `;

c = c.slice(0, start) + replacement + c.slice(end);
fs.writeFileSync(p, c);
console.log('patched');
