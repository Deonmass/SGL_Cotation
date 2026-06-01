import type { SuiviDouaneFieldDef } from './suiviDouaneFields';
import { getPrededouanementFields, REGULARISATION_FIELDS, type ProcedureType, type TitreExo } from './suiviDouaneFields';

export type OpenDossier2FieldType = 'text' | 'date' | 'select' | 'boolean' | 'textarea' | 'file' | 'number';

export type OpenDossier2SuggestSource =
  | 'lignes_maritimes'
  | 'compagnie_aerienne'
  | 'points_entree'
  | 'bureau_douane'
  | 'entrepot_sous_douane'
  | 'gestionnaire_region';

export type OpenDossier2Field = {
  key: string;
  label: string;
  inputType: OpenDossier2FieldType;
  options?: string[];
  highlight?: 'red' | 'green';
  disabled?: boolean;
  bindForm?: boolean;
  maritimeOnly?: boolean;
  airOnly?: boolean;
  hidden?: boolean;
  suggestSource?: OpenDossier2SuggestSource;
};

export type OpenDossierContainerRow = {
  id: string;
  numero: string;
  type: string;
  taille: string;
  owner: string;
  poids: string;
  volume: string;
  tare: string;
  numeroPlomb: string;
  temperatureRequise: string;
  conditionTransport: string;
};

export const MOV_OPTIONS = ['IMPORT', 'EXPORT'] as const;
export const MODE_OPTIONS = ['MARITIME', 'AIR', 'ROUTE', 'FLUVIAL'] as const;

export const MODE_EXPEDITION_OPTIONS = [
  'FCL-FCL',
  'FCL-LCL',
  'LCL-FCL',
  'LCL-LCL',
  'Conventionnelle',
] as const;

export const CONTAINER_TYPE_OPTIONS = ['Dry', 'Reefer', 'Open Top', 'Flatrack', 'Tank', 'High Cube'];
export const CONTAINER_SIZE_OPTIONS = ['20ft', '40ft'];
export const OWNER_OPTIONS = ['COC', 'SOC'];
export const CONDITION_TRANSPORT_OPTIONS = ['Avec Genset', 'Sans Genset'];

/** Condition d'emballage / type de colis (résumé cargo) */
export const CONDITION_EMBALLAGE_OPTIONS = [
  'Palettes',
  'Carton',
  'Fût',
  'Vrac',
  'Sacs',
  'Bobines',
  'Colis',
  'Autre',
] as const;

export const STATUT_FISCAL_OPTIONS = ['EXO', 'FULL'] as const;
export const TYPE_EXO_OPTIONS = [
  'Exo diplomatique',
  'Exo ONG humanitaire',
  'Exo Projet financé',
  'Exo Minière et pétrolière',
  'Exo Institution publique',
  'Admition temporaire',
  'Franchise déménagement et mission temporaire',
  'Exo partielle',
] as const;

export const TITRE_EXO_FORM_OPTIONS = [
  'NV',
  'Arreté Interministeriel',
  'Titre de confirmation du paiement de la fiscalité indirecte',
] as const;

export const TYPE_DECLARATION_OPTIONS = ['IM4', 'DP9', 'IM4 Incomplete', 'TR8'] as const;

export const REGULARISATION_DECLARATION_TYPES = ['DP9', 'IM4 Incomplete', 'TR8'] as const;

/** Vrai si le type de déclaration n'est pas IM4 (régularisation requise). */
export function declarationTypeRequiresRegularisation(typeDeclaration: string): boolean {
  const key = String(typeDeclaration || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!key) return false;
  return key !== 'im4';
}

export const PROCEDURE_UI_OPTIONS = [
  { value: 'capital' as const, label: 'Kinshasa' },
  { value: 'provincial' as const, label: 'Province' },
];

export const OPEN_DOSSIER2_TABS = [
  { id: 'general' as const, label: 'Informations générales', shortLabel: 'Général' },
  { id: 'cargo' as const, label: 'Détails Cargo', shortLabel: 'Cargo' },
  { id: 'checklist' as const, label: 'Gestion documentaire', shortLabel: 'Documents' },
  { id: 'douane' as const, label: 'Douane', shortLabel: 'Douane' },
];

export type OpenDossier2TabId = (typeof OPEN_DOSSIER2_TABS)[number]['id'];

export type OpenDossier2FieldGroup = {
  title: string;
  fields: OpenDossier2Field[];
};

export const MARITIME_GENERAL_FIELDS: OpenDossier2Field[] = [
  { key: 'modeExpedition', label: 'Mode expédition', inputType: 'select', options: [...MODE_EXPEDITION_OPTIONS], maritimeOnly: true },
  { key: 'eta', label: 'ETA', inputType: 'date', bindForm: true },
  { key: 'ata', label: 'ATA', inputType: 'date', bindForm: true },
  { key: 'dateOuverture', label: 'Date ouverture', inputType: 'date', bindForm: true },
  { key: 'origine', label: 'Origine', inputType: 'text' },
  { key: 'pod', label: 'POD', inputType: 'text' },
  { key: 'shipperInfo', label: 'Shipper information', inputType: 'textarea' },
  { key: 'consigneeInfo', label: 'Consignee information', inputType: 'textarea' },
  { key: 'nature', label: 'Nature', inputType: 'text' },
  { key: 'hsCode', label: 'HS code', inputType: 'text' },
  { key: 'numeroBl', label: 'N° BL', inputType: 'text' },
  { key: 'shippingLine', label: 'Shipping line', inputType: 'text', suggestSource: 'lignes_maritimes' },
  { key: 'pointEntree', label: "Point d'entrée", inputType: 'text', suggestSource: 'points_entree' },
  { key: 'bureauDedouanement', label: 'Bureau de dédouanement', inputType: 'text', suggestSource: 'bureau_douane' },
  { key: 'entrepotSousDouane', label: 'Entrepôt sous douane', inputType: 'text', suggestSource: 'entrepot_sous_douane' },
  { key: 'gestionnaireDossier', label: 'Gestionnaire dossier', inputType: 'text', suggestSource: 'gestionnaire_region' },
  { key: 'region', label: 'Région', inputType: 'text', hidden: true },
  { key: 'valeurFob', label: 'Valeur FOB', inputType: 'number' },
  { key: 'fret', label: 'Fret', inputType: 'number' },
  { key: 'assurance', label: 'Assurance', inputType: 'number' },
  { key: 'autresAjustementValeur', label: 'Autres ajustement lié à la valeur', inputType: 'number' },
  { key: 'cif', label: 'CIF', inputType: 'number', disabled: true },
];

export const MARITIME_GENERAL_FIELD_GROUPS: OpenDossier2FieldGroup[] = [
  {
    title: 'Expédition & dates',
    fields: MARITIME_GENERAL_FIELDS.filter((f) =>
      ['modeExpedition', 'eta', 'ata', 'dateOuverture', 'origine', 'pod'].includes(f.key)
    ),
  },
  {
    title: 'Parties & marchandise',
    fields: MARITIME_GENERAL_FIELDS.filter((f) =>
      ['shipperInfo', 'consigneeInfo', 'nature', 'hsCode'].includes(f.key)
    ),
  },
  {
    title: 'Transport maritime',
    fields: MARITIME_GENERAL_FIELDS.filter((f) =>
      ['numeroBl', 'shippingLine', 'pointEntree', 'bureauDedouanement', 'entrepotSousDouane'].includes(f.key)
    ),
  },
  {
    title: 'Gestion dossier',
    fields: MARITIME_GENERAL_FIELDS.filter((f) => ['gestionnaireDossier', 'region'].includes(f.key)),
  },
  {
    title: 'Valeur en douane',
    fields: MARITIME_GENERAL_FIELDS.filter((f) =>
      ['valeurFob', 'fret', 'assurance', 'autresAjustementValeur', 'cif'].includes(f.key)
    ),
  },
];

export const CONTAINER_FIELD_GROUPS: OpenDossier2FieldGroup[] = [
  {
    title: 'Identification',
    fields: [
      { key: 'numero', label: 'N° conteneur', inputType: 'text' },
      { key: 'type', label: 'Type', inputType: 'select', options: CONTAINER_TYPE_OPTIONS },
      { key: 'taille', label: 'Taille', inputType: 'select', options: CONTAINER_SIZE_OPTIONS },
      { key: 'owner', label: 'Owner', inputType: 'select', options: OWNER_OPTIONS },
    ],
  },
  {
    title: 'Mesures & scellé',
    fields: [
      { key: 'poids', label: 'Poids', inputType: 'text' },
      { key: 'volume', label: 'Volume', inputType: 'text' },
      { key: 'tare', label: 'Tare', inputType: 'text' },
      { key: 'numeroPlomb', label: 'N° plomb', inputType: 'text' },
    ],
  },
  {
    title: 'Reefer',
    fields: [
      { key: 'temperatureRequise', label: 'Température requise', inputType: 'text' },
      { key: 'conditionTransport', label: "Condition d'emballage", inputType: 'select', options: CONDITION_TRANSPORT_OPTIONS },
    ],
  },
];

export const CONVENTIONNELLE_CARGO_FIELDS: OpenDossier2Field[] = [
  { key: 'collisage', label: 'Collisage', inputType: 'text' },
  { key: 'typeEmballage', label: "Type d'emballage", inputType: 'select', options: ['Carton', 'Palette', 'Fût', 'Caisse', 'Autre'] },
  { key: 'poidsMasse', label: 'Poids masse', inputType: 'text' },
  { key: 'volume', label: 'Volume', inputType: 'text', bindForm: true },
];

export const MEMO_MARITIME_FIELDS: OpenDossier2Field[] = [
  { key: 'date_demande_memo', label: 'Date demande MEMO', inputType: 'date', maritimeOnly: true },
  { key: 'date_retrait_memo', label: 'Date Retrait MEMO', inputType: 'date', maritimeOnly: true },
  { key: 'numero_memo', label: 'Numéro MEMO', inputType: 'text', maritimeOnly: true },
];

export const FILE_UPLOAD_FIELDS: OpenDossier2Field[] = [
  { key: 'upload_file_draft', label: 'Upload file DRAFT', inputType: 'file', highlight: 'green' },
  { key: 'upload_file_approved', label: 'Upload file APPROVED', inputType: 'file', highlight: 'green' },
];

export const DEDOUANEMENT_FIELDS: OpenDossier2Field[] = REGULARISATION_FIELDS.map((f) => ({
  key: f.key,
  label: f.label,
  inputType: f.inputType,
}));

export const OPEN_DOSSIER2_CUSTOMS_CONFIG_FIELDS: OpenDossier2Field[] = [
  { key: 'statutFiscalDouanier', label: 'Statut fiscal douanier', inputType: 'select', options: [...STATUT_FISCAL_OPTIONS] },
  { key: 'declarant', label: 'Déclarant', inputType: 'text' },
  { key: 'typeExo', label: "Type d'exo", inputType: 'select', options: [...TYPE_EXO_OPTIONS] },
  { key: 'titreExoForm', label: "Titre d'exo", inputType: 'select', options: [...TITRE_EXO_FORM_OPTIONS] },
  { key: 'typeDeclaration', label: 'Type de déclaration', inputType: 'select', options: [...TYPE_DECLARATION_OPTIONS] },
];

export const CONVENTIONNELLE_CARGO_FIELD_GROUPS: OpenDossier2FieldGroup[] = [
  { title: 'Marchandise conventionnelle', fields: CONVENTIONNELLE_CARGO_FIELDS },
];

export const AIR_CARGO_UNITE_OPTIONS = ['Cm', 'm', 'mm', 'inch'] as const;
export type AirCargoUnite = (typeof AIR_CARGO_UNITE_OPTIONS)[number];

const AIR_CARGO_INCH_TO_CBM = Math.pow(2.54 / 100, 3);

function parseAirCargoNum(value: string): number {
  return Number(String(value || '').replace(',', '.')) || 0;
}

function formatAirCargoComputed(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  const rounded = Math.round(value * 10000) / 10000;
  return String(rounded);
}

export type OpenDossierAirCargoRow = {
  id: string;
  longueur: string;
  largeur: string;
  hauteur: string;
  unite: string;
  nombreColis: string;
  cbm: string;
  poids: string;
  poidsVolume: string;
  typeEmballage: string;
};

export const AIR_CARGO_TABLE_COLUMNS: OpenDossier2Field[] = [
  { key: 'longueur', label: 'L', inputType: 'number' },
  { key: 'largeur', label: 'l', inputType: 'number' },
  { key: 'hauteur', label: 'H', inputType: 'number' },
  { key: 'unite', label: 'Unité', inputType: 'select', options: [...AIR_CARGO_UNITE_OPTIONS] },
  { key: 'nombreColis', label: 'Nombre de colis', inputType: 'number' },
  { key: 'cbm', label: 'CBM', inputType: 'number', disabled: true },
  { key: 'poids', label: 'Poids', inputType: 'number' },
  { key: 'poidsVolume', label: 'Poids Volume', inputType: 'number', disabled: true },
  {
    key: 'typeEmballage',
    label: "Type d'emballage",
    inputType: 'select',
    options: [...CONDITION_EMBALLAGE_OPTIONS],
  },
];

export type AirCargoSummary = {
  lineCount: number;
  nombreColis: number;
  cbm: number;
  poids: number;
  poidsVolume: number;
};

/** CBM = L × l × H × nombre de colis, converti en m³ selon l'unité (ex. cm : / 1 000 000). */
export function computeAirCargoCbmFromDimensions(row: OpenDossierAirCargoRow): number {
  const L = parseAirCargoNum(row.longueur);
  const l = parseAirCargoNum(row.largeur);
  const H = parseAirCargoNum(row.hauteur);
  const nombreColis = parseAirCargoNum(row.nombreColis);
  if (L <= 0 || l <= 0 || H <= 0 || nombreColis <= 0) return 0;

  const volume = L * l * H * nombreColis;
  const unite = String(row.unite || 'Cm')
    .trim()
    .toLowerCase();

  if (unite === 'm') return volume;
  if (unite === 'mm') return volume / 1_000_000_000;
  if (unite === 'inch') return volume * AIR_CARGO_INCH_TO_CBM;
  return volume / 1_000_000;
}

export function airCargoRowCbm(row: OpenDossierAirCargoRow): number {
  const stored = parseAirCargoNum(row.cbm);
  if (stored > 0) return stored;
  return computeAirCargoCbmFromDimensions(row);
}

export function airCargoRowPoidsVolume(row: OpenDossierAirCargoRow): number {
  const stored = parseAirCargoNum(row.poidsVolume);
  if (stored > 0) return stored;
  return airCargoRowCbm(row) * 167;
}

export function computeAirCargoSummaryFromRows(rows: OpenDossierAirCargoRow[]): AirCargoSummary {
  let cbm = 0;
  let poids = 0;
  let poidsVolume = 0;
  let nombreColis = 0;
  for (const row of rows) {
    const rowCbm = airCargoRowCbm(row);
    cbm += rowCbm;
    poids += parseAirCargoNum(row.poids);
    poidsVolume += airCargoRowPoidsVolume(row);
    nombreColis += parseAirCargoNum(row.nombreColis);
  }
  return { lineCount: rows.length, nombreColis, cbm, poids, poidsVolume };
}

export function newAirCargoRow(): OpenDossierAirCargoRow {
  return {
    id: `air-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    longueur: '',
    largeur: '',
    hauteur: '',
    unite: 'Cm',
    nombreColis: '',
    cbm: '',
    poids: '',
    poidsVolume: '',
    typeEmballage: '',
  };
}

export function patchAirCargoRowWithCbm(row: OpenDossierAirCargoRow, patch: Partial<OpenDossierAirCargoRow>): OpenDossierAirCargoRow {
  const next = { ...row, ...patch };
  const recalcKeys = ['longueur', 'largeur', 'hauteur', 'unite', 'nombreColis'] as const;
  const shouldRecalc = recalcKeys.some((key) => key in patch);
  if (shouldRecalc) {
    const cbm = computeAirCargoCbmFromDimensions(next);
    next.cbm = formatAirCargoComputed(cbm);
    next.poidsVolume = formatAirCargoComputed(cbm * 167);
  }
  return next;
}

export function resolveOpenDossier2Field(field: OpenDossier2Field, mode: string): OpenDossier2Field | null {
  const isMaritime = mode === 'MARITIME';
  const isAir = mode === 'AIR';
  if (field.maritimeOnly && !isMaritime) return null;
  if (field.airOnly && !isAir) return null;

  let label = field.label;
  let suggestSource = field.suggestSource;

  if (isAir) {
    if (field.key === 'numeroBl') label = 'N° LTA';
    if (field.key === 'pod') label = 'AOD';
    if (field.key === 'shippingLine') {
      label = 'Compagnie aérienne';
      suggestSource = 'compagnie_aerienne';
    }
  }

  return { ...field, label, suggestSource };
}

export function getGeneralFieldGroups(mode: string): OpenDossier2FieldGroup[] {
  return MARITIME_GENERAL_FIELD_GROUPS.map((group) => {
    let title = group.title;
    if (mode === 'AIR' && title === 'Transport maritime') title = 'Transport aérien';
    const fields = group.fields
      .map((f) => resolveOpenDossier2Field(f, mode))
      .filter((f): f is OpenDossier2Field => f !== null);
    return { title, fields };
  }).filter((g) => g.fields.length > 0);
}

export const CUSTOMS_CONFIG_FIELD_GROUPS: OpenDossier2FieldGroup[] = [
  { title: 'Paramètres douaniers', fields: OPEN_DOSSIER2_CUSTOMS_CONFIG_FIELDS },
];

export const DEDOUANEMENT_FIELD_GROUPS: OpenDossier2FieldGroup[] = [
  { title: 'Liquidation & déclaration', fields: DEDOUANEMENT_FIELDS },
];

export function mapTitreExoFormToSuivi(titre: string): TitreExo {
  if (titre === 'NV') return 'NV';
  if (titre.includes('Arret')) return 'Arrete';
  return 'IC';
}

export function getExoFormFields(
  titreExoForm: string,
  procedure: ProcedureType,
  isMaritime: boolean
): OpenDossier2Field[] {
  const titre = mapTitreExoFormToSuivi(titreExoForm);
  const fromSuivi: OpenDossier2Field[] = getPrededouanementFields(procedure, titre).map((f: SuiviDouaneFieldDef) => ({
    key: f.key,
    label: f.label,
    inputType: f.inputType,
  }));

  const withFiles: OpenDossier2Field[] = [];
  let draftInserted = false;
  for (const field of fromSuivi) {
    withFiles.push(field);
    const labelKey = field.label.toLowerCase();
    if (!draftInserted && labelKey.includes('validation') && labelKey.includes('client')) {
      withFiles.push(FILE_UPLOAD_FIELDS[0]);
      draftInserted = true;
    }
  }
  if (!draftInserted && fromSuivi.length > 0) {
    withFiles.splice(Math.min(4, withFiles.length), 0, FILE_UPLOAD_FIELDS[0]);
  }
  withFiles.push(...MEMO_MARITIME_FIELDS.filter(() => isMaritime));
  withFiles.push(FILE_UPLOAD_FIELDS[1]);

  const texoKeys = new Set([
    'date_saisie_texo_capital_ic',
    'numero_texo_capital_nv',
    'date_validation_texo_capital_nv',
    'date_saisie_dexo_capital_nv',
    'numero_dexo_capital_nv',
    'date_validation_dexo_capital_nv',
    'date_nac_capital_monusco',
    'numero_nac_capital_monusco',
  ]);
  return withFiles.filter((f) => {
    if (procedure === 'provincial' && texoKeys.has(f.key) && titre === 'NV') return false;
    if (procedure === 'capital' && (f.key === 'date_nac_capital_monusco' || f.key === 'numero_nac_capital_monusco') && titre === 'NV') {
      return false;
    }
    return true;
  });
}

export function computeCif(values: Record<string, string>): string {
  const fob = Number(values.valeurFob || 0);
  const fret = Number(values.fret || 0);
  const assurance = Number(values.assurance || 0);
  const autres = Number(values.autresAjustementValeur || 0);
  if (!fob && !fret && !assurance && !autres) return '';
  return String(fob + fret + assurance + autres);
}

export type CargoSummary = {
  count20ft: number;
  count40ft: number;
  totalContainers: number;
  totalPoids: number;
  totalVolume: number;
};

export function computeCargoSummary(containers: OpenDossierContainerRow[]): CargoSummary {
  let count20ft = 0;
  let count40ft = 0;
  let totalPoids = 0;
  let totalVolume = 0;
  for (const row of containers) {
    const taille = String(row.taille || '').toLowerCase();
    if (taille.includes('20')) count20ft += 1;
    else if (taille.includes('40')) count40ft += 1;
    totalPoids += Number(String(row.poids || '').replace(',', '.')) || 0;
    totalVolume += Number(String(row.volume || '').replace(',', '.')) || 0;
  }
  return {
    count20ft,
    count40ft,
    totalContainers: containers.length,
    totalPoids,
    totalVolume,
  };
}

export function newContainerRow(): OpenDossierContainerRow {
  return {
    id: `ctr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    numero: '',
    type: 'Dry',
    taille: '20ft',
    owner: 'COC',
    poids: '',
    volume: '',
    tare: '',
    numeroPlomb: '',
    temperatureRequise: '',
    conditionTransport: '',
  };
}

/** @deprecated — ancien wizard */
export const OPEN_DOSSIER2_STEPS = OPEN_DOSSIER2_TABS;
export type OpenDossier2StepId = OpenDossier2TabId;
export const OPEN_DOSSIER2_GENERAL_FIELDS = MARITIME_GENERAL_FIELDS;
export const OPEN_DOSSIER2_CUSTOMS_FIELDS = OPEN_DOSSIER2_CUSTOMS_CONFIG_FIELDS;
export const OPEN_DOSSIER2_NOTE_VERBALE_ROWS: Array<{
  kinshasa?: Pick<SuiviDouaneFieldDef, 'key' | 'label' | 'inputType'>;
  province?: Pick<SuiviDouaneFieldDef, 'key' | 'label' | 'inputType'>;
}> = [];
