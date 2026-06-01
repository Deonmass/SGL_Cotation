import fs from 'fs';
import XLSX from 'xlsx';

const wb = XLSX.readFile('c:/Users/Shipping GL/Documents/SUIVI DOUANE.xlsx');
const EXO = ['IC', 'NV', 'Arrete', 'MONUSCO'];

function slug(l) {
  return (
    l
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'field'
  );
}

function parseSheet(sheetName, procedure) {
  const d = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
  const fields = [];
  const regularisation = [];
  let inReg = false;
  for (let r = 5; r < d.length; r++) {
    const row = d[r];
    if (!row) continue;
    const first = String(row[0] || '').trim();
    if (first === 'REGULARISATION') {
      inReg = true;
      continue;
    }
    if (inReg) {
      if (first === 'Donnée' || !first) continue;
      regularisation.push({
        key: slug(first),
        label: first,
        inputType: /^date/i.test(first) ? 'date' : 'text',
        procedure,
      });
      continue;
    }
    if (first === 'Donnée') continue;
    for (let c = 0; c < 8; c += 2) {
      const label = String(row[c] || '').trim();
      if (!label) continue;
      fields.push({
        key: `${slug(label)}_${procedure}_${EXO[c / 2].toLowerCase()}`,
        label,
        exo: EXO[c / 2],
        inputType: /^date/i.test(label) ? 'date' : 'text',
        procedure,
      });
    }
  }
  return { fields, regularisation };
}

const capital = parseSheet('CAPITAL', 'capital');
const province = parseSheet('PROVINCE', 'provincial');
const allFields = [...capital.fields, ...province.fields];

const lines = [];
lines.push('// Generated from SUIVI DOUANE.xlsx — run: node scripts/generate-suivi-douane-fields.mjs');
lines.push('');
lines.push("export type RegimeImportation = 'exo' | 'fulltax';");
lines.push("export type ProcedureType = 'capital' | 'provincial';");
lines.push("export type TitreExo = 'IC' | 'NV' | 'Arrete' | 'MONUSCO';");
lines.push("export type SuiviDouaneFieldInput = 'text' | 'date';");
lines.push('');
lines.push('export type SuiviDouaneFieldDef = {');
lines.push('  key: string;');
lines.push('  label: string;');
lines.push('  exo: TitreExo;');
lines.push('  inputType: SuiviDouaneFieldInput;');
lines.push('  procedure: ProcedureType;');
lines.push('};');
lines.push('');
lines.push('export type RegularisationFieldDef = {');
lines.push('  key: string;');
lines.push('  label: string;');
lines.push('  inputType: SuiviDouaneFieldInput;');
lines.push('  procedure: ProcedureType;');
lines.push('};');
lines.push('');
lines.push('export const REGIME_OPTIONS = [');
lines.push("  { value: 'exo' as const, label: 'Exo' },");
lines.push("  { value: 'fulltax' as const, label: 'Fulltax' },");
lines.push('];');
lines.push('');
lines.push('export const PROCEDURE_OPTIONS = [');
lines.push("  { value: 'capital' as const, label: 'Capital' },");
lines.push("  { value: 'provincial' as const, label: 'Provinciale' },");
lines.push('];');
lines.push('');
lines.push('export const TITRE_EXO_OPTIONS = [');
lines.push("  { value: 'IC' as const, label: 'IC' },");
lines.push("  { value: 'NV' as const, label: 'NV' },");
lines.push("  { value: 'Arrete' as const, label: 'Arrêté' },");
lines.push("  { value: 'MONUSCO' as const, label: 'MONUSCO' },");
lines.push('];');
lines.push('');
lines.push(`export const PREDEDOUANEMENT_FIELDS: SuiviDouaneFieldDef[] = ${JSON.stringify(allFields, null, 2)};`);
lines.push('');
lines.push(
  `export const REGULARISATION_FIELDS: RegularisationFieldDef[] = ${JSON.stringify(province.regularisation, null, 2)};`
);
lines.push('');
lines.push('export function getPrededouanementFields(procedure: ProcedureType, titreExo: TitreExo): SuiviDouaneFieldDef[] {');
lines.push('  return PREDEDOUANEMENT_FIELDS.filter((f) => f.procedure === procedure && f.exo === titreExo);');
lines.push('}');
lines.push('');
lines.push('export type SuiviDouanePrededouanementData = {');
lines.push('  regime: RegimeImportation;');
lines.push('  procedure: ProcedureType;');
lines.push('  titreExo: TitreExo;');
lines.push('  values: Record<string, string>;');
lines.push('  regularisation: Record<string, string>;');
lines.push('};');
lines.push('');
lines.push('export type SuiviDouaneStored = { prededouanement?: SuiviDouanePrededouanementData };');
lines.push('');
lines.push('export const defaultPrededouanement = (): SuiviDouanePrededouanementData => ({');
lines.push("  regime: 'exo',");
lines.push("  procedure: 'capital',");
lines.push("  titreExo: 'IC',");
lines.push('  values: {},');
lines.push('  regularisation: {},');
lines.push('});');
lines.push('');
lines.push('export function parseSuiviDouane(raw: unknown): SuiviDouaneStored {');
lines.push("  if (raw == null || raw === '') return {};");
lines.push('  let parsed: unknown = raw;');
lines.push("  if (typeof raw === 'string') {");
lines.push('    try { parsed = JSON.parse(raw); } catch { return {}; }');
lines.push('  }');
lines.push("  if (!parsed || typeof parsed !== 'object') return {};");
lines.push('  const o = parsed as Record<string, unknown>;');
lines.push('  const p = o.prededouanement;');
lines.push("  if (!p || typeof p !== 'object') return {};");
lines.push('  const pr = p as Record<string, unknown>;');
lines.push("  const regime = pr.regime === 'fulltax' ? 'fulltax' : 'exo';");
lines.push("  const procedure = pr.procedure === 'provincial' ? 'provincial' : 'capital';");
lines.push("  const titreRaw = String(pr.titreExo || 'IC');");
lines.push("  const titreExo = (['IC', 'NV', 'Arrete', 'MONUSCO'] as const).includes(titreRaw as TitreExo)");
lines.push('    ? (titreRaw as TitreExo)');
lines.push("    : 'IC';");
lines.push('  const values =');
lines.push("    pr.values && typeof pr.values === 'object' && !Array.isArray(pr.values)");
lines.push('      ? Object.fromEntries(');
lines.push('          Object.entries(pr.values as Record<string, unknown>).map(([k, v]) => [k, String(v != null ? v : "")])');
lines.push('        )');
lines.push('      : {};');
lines.push('  const regularisation =');
lines.push("    pr.regularisation && typeof pr.regularisation === 'object' && !Array.isArray(pr.regularisation)");
lines.push('      ? Object.fromEntries(');
lines.push(
  '          Object.entries(pr.regularisation as Record<string, unknown>).map(([k, v]) => [k, String(v != null ? v : "")])'
);
lines.push('        )');
lines.push('      : {};');
lines.push('  return { prededouanement: { regime, procedure, titreExo, values, regularisation } };');
lines.push('}');

fs.writeFileSync('src/data/suiviDouaneFields.ts', lines.join('\n'));
console.log('OK', allFields.length, 'prededouanement fields,', province.regularisation.length, 'regularisation');
