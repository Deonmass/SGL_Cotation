// Generated from SUIVI DOUANE.xlsx — run: node scripts/generate-suivi-douane-fields.mjs

export type RegimeImportation = 'exo' | 'fulltax';
export type ProcedureType = 'capital' | 'provincial';
export type TitreExo = 'IC' | 'NV' | 'Arrete' | 'MONUSCO';
export type SuiviDouaneFieldInput = 'text' | 'date';

export type SuiviDouaneFieldDef = {
  key: string;
  label: string;
  exo: TitreExo;
  inputType: SuiviDouaneFieldInput;
  procedure: ProcedureType;
};

export type RegularisationFieldDef = {
  key: string;
  label: string;
  inputType: SuiviDouaneFieldInput;
  procedure: ProcedureType;
};

export const REGIME_OPTIONS = [
  { value: 'exo' as const, label: 'Exo' },
  { value: 'fulltax' as const, label: 'Fulltax' },
];

export const PROCEDURE_OPTIONS = [
  { value: 'capital' as const, label: 'Capital' },
  { value: 'provincial' as const, label: 'Provinciale' },
];

export const TITRE_EXO_OPTIONS = [
  { value: 'IC' as const, label: 'IC' },
  { value: 'NV' as const, label: 'NV' },
  { value: 'Arrete' as const, label: 'Arrêté' },
  { value: 'MONUSCO' as const, label: 'MONUSCO' },
];

export const PREDEDOUANEMENT_FIELDS: SuiviDouaneFieldDef[] = [
  {
    "key": "numero_ic_capital_ic",
    "label": "Numero IC",
    "exo": "IC",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "numero_oad_capital_nv",
    "label": "Numero OAD",
    "exo": "NV",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "numero_arrete_capital_arrete",
    "label": "Numero Arreté",
    "exo": "Arrete",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "numero_nv_capital_monusco",
    "label": "Numero NV",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_ic_capital_ic",
    "label": "Date Saisie IC",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_oad_capital_nv",
    "label": "Date saisie OAD",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_arrete_capital_arrete",
    "label": "Date validation Arreté",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_obtention_nv_capital_monusco",
    "label": "Date obtention NV",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_soumission_ic_au_client_capital_ic",
    "label": "Date soumission IC au client",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_soumission_oad_au_client_capital_nv",
    "label": "Date soumission OAD au client",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_echeance_arrete_capital_arrete",
    "label": "Date echeance Arreté",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_nv_capital_monusco",
    "label": "Date validation NV",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_ic_par_le_client_capital_ic",
    "label": "Date validation IC par le client",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_oad_au_client_capital_nv",
    "label": "Date validation OAD au client",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "validite_arrete_capital_arrete",
    "label": "Validite arrete",
    "exo": "Arrete",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_obtention_asd_capital_monusco",
    "label": "Date obtention ASD",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_ic_cellule_fiscal_capital_ic",
    "label": "Date saisie IC Cellule Fiscal",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_formulaire_d_exoneration_capital_nv",
    "label": "Date saisie Formulaire d'exoneration",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "numero_asd_capital_monusco",
    "label": "Numero ASD",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_demande_declaration_incomplete_capital_ic",
    "label": "Date demande declaration Incomplete",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_depot_formulaire_d_exoneration_au_client_capital_nv",
    "label": "Date depot Formulaire d'exoneration au client",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "numero_ie_capital_monusco",
    "label": "Numero IE",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_depot_demande_declaration_incomplete_capital_ic",
    "label": "Date depot demande declaration Incomplete",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_depot_nv_au_minafet_capital_nv",
    "label": "Date depot NV au MINAFET",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_ie_capital_monusco",
    "label": "Date Saisie IE",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_demande_declaration_incomplete_capital_ic",
    "label": "Date validation demande declaration Incomplete",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_nv_par_le_minafet_capital_nv",
    "label": "Date Validation NV par le MINAFET",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_soumission_ie_au_client_capital_monusco",
    "label": "Date soumission IE au client",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_message_phonie_capital_ic",
    "label": "Date message phonie",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "numero_reference_validation_nv_capital_nv",
    "label": "Numero reference validation  NV",
    "exo": "NV",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_validation_ie_par_le_client_capital_monusco",
    "label": "Date validation IE par le client",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "numero_message_phonie_capital_ic",
    "label": "Numero message phonie",
    "exo": "IC",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_transmission_nv_du_minafet_a_la_dgda_capital_nv",
    "label": "Date transmission NV du MINAFET a la DGDA",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_depot_ie_nv_asd_dgda_capital_monusco",
    "label": "Date depot IE, NV, ASD DGDA",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_texo_capital_ic",
    "label": "Date saisie TEXO",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_nv_dgda_capital_nv",
    "label": "Date validation NV DGDA",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_ie_dgda_capital_monusco",
    "label": "Date validation IE DGDA",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "numero_texo_capital_ic",
    "label": "Numero TEXO",
    "exo": "IC",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "numero_validation_nv_dgda_capital_nv",
    "label": "Numero validation  NV DGDA",
    "exo": "NV",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "numero_validation_ie_dgda_capital_monusco",
    "label": "Numero validation  IE DGDA",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_validation_texo_capital_ic",
    "label": "Date validation TEXO",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_retrait_nv_valide_a_la_dgda_capital_nv",
    "label": "Date retrait NV Validé a la DGDA",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_retrait_ie_valide_a_la_dgda_capital_monusco",
    "label": "Date retrait IE Validé a la DGDA",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_dexo_capital_ic",
    "label": "Date saisie DEXO",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_texo_capital_nv",
    "label": "Date saisie TEXO",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_transmission_ie_valide_en_province_capital_monusco",
    "label": "Date transmission IE validé en province",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "numero_dexo_capital_ic",
    "label": "Numero DEXO",
    "exo": "IC",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "numero_texo_capital_nv",
    "label": "Numero TEXO",
    "exo": "NV",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_depot_ie_valide_a_la_direction_provinciale_capital_monusco",
    "label": "Date depot IE validé a la Direction Provinciale",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_dexo_capital_ic",
    "label": "Date validation DEXO",
    "exo": "IC",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_validation_texo_capital_nv",
    "label": "Date validation TEXO",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_nac_capital_monusco",
    "label": "Date NAC",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "date_saisie_dexo_capital_nv",
    "label": "Date saisie DEXO",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "numero_nac_capital_monusco",
    "label": "Numero NAC",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "numero_dexo_capital_nv",
    "label": "Numero DEXO",
    "exo": "NV",
    "inputType": "text",
    "procedure": "capital"
  },
  {
    "key": "date_validation_dexo_capital_nv",
    "label": "Date validation DEXO",
    "exo": "NV",
    "inputType": "date",
    "procedure": "capital"
  },
  {
    "key": "numero_ic_provincial_ic",
    "label": "Numero IC",
    "exo": "IC",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "numero_ie_provincial_nv",
    "label": "Numero IE",
    "exo": "NV",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "numero_arrete_provincial_arrete",
    "label": "Numero Arreté",
    "exo": "Arrete",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "numero_nv_provincial_monusco",
    "label": "Numero NV",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_saisie_ic_provincial_ic",
    "label": "Date Saisie IC",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_saisie_ie_provincial_nv",
    "label": "Date Saisie IE",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_arrete_provincial_arrete",
    "label": "Date validation Arreté",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_obtention_nv_provincial_monusco",
    "label": "Date obtention NV",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_soumission_ic_au_client_provincial_ic",
    "label": "Date soumission IC au client",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_soumission_ie_au_client_provincial_nv",
    "label": "Date soumission IE au client",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_echeance_arrete_provincial_arrete",
    "label": "Date echeance Arreté",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_nv_provincial_monusco",
    "label": "Date validation NV",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_ic_par_le_client_provincial_ic",
    "label": "Date validation IC par le client",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_ie_par_le_client_provincial_nv",
    "label": "Date validation IE par le client",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "validite_arrete_provincial_arrete",
    "label": "Validite arrete",
    "exo": "Arrete",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_obtention_asd_provincial_monusco",
    "label": "Date obtention ASD",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_saisie_ic_cellule_fiscal_provincial_ic",
    "label": "Date saisie IC Cellule Fiscal",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_depot_nv_au_minafet_provincial_nv",
    "label": "Date depot NV au MINAFET",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_ie_provincial_arrete",
    "label": "Numero IE",
    "exo": "Arrete",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "numero_asd_provincial_monusco",
    "label": "Numero ASD",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_demande_declaration_incomplete_provincial_ic",
    "label": "Date demande declaration Incomplete",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_nv_par_le_minafet_provincial_nv",
    "label": "Date Validation NV par le MINAFET",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_saisie_ie_provincial_arrete",
    "label": "Date Saisie IE",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_ie_provincial_monusco",
    "label": "Numero IE",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_depot_demande_declaration_incomplete_provincial_ic",
    "label": "Date depot demande declaration Incomplete",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_reference_validation_nv_provincial_nv",
    "label": "Numero reference validation  NV",
    "exo": "NV",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_soumission_ie_au_client_provincial_arrete",
    "label": "Date soumission IE au client",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_saisie_ie_provincial_monusco",
    "label": "Date Saisie IE",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_demande_declaration_incomplete_provincial_ic",
    "label": "Date validation demande declaration Incomplete",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_transmission_nv_du_minafet_a_la_dgda_provincial_nv",
    "label": "Date transmission NV du MINAFET a la DGDA",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_ie_par_le_client_provincial_arrete",
    "label": "Date validation IE par le client",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_soumission_ie_au_client_provincial_monusco",
    "label": "Date soumission IE au client",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_message_phonie_provincial_ic",
    "label": "Date message phonie",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_ie_dgda_provincial_nv",
    "label": "Date validation IE DGDA",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_depot_ie_dgda_provincial_arrete",
    "label": "Date depot IE DGDA",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_ie_par_le_client_provincial_monusco",
    "label": "Date validation IE par le client",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_message_phonie_provincial_ic",
    "label": "Numero message phonie",
    "exo": "IC",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "numero_validation_ie_dgda_provincial_nv",
    "label": "Numero validation  IE DGDA",
    "exo": "NV",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_ie_dgda_provincial_arrete",
    "label": "Date validation IE DGDA",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_depot_ie_nv_asd_dgda_provincial_monusco",
    "label": "Date depot IE, NV, ASD DGDA",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_nac_provincial_ic",
    "label": "Date NAC",
    "exo": "IC",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_retrait_ie_valide_a_la_dgda_provincial_nv",
    "label": "Date retrait IE Validé a la DGDA",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_validation_ie_dgda_provincial_arrete",
    "label": "Numero validation  IE DGDA",
    "exo": "Arrete",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_ie_dgda_provincial_monusco",
    "label": "Date validation IE DGDA",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_nac_provincial_ic",
    "label": "Numero NAC",
    "exo": "IC",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_transmission_ie_valide_en_province_provincial_nv",
    "label": "Date transmission IE validé en province",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_retrait_ie_valide_a_la_dgda_provincial_arrete",
    "label": "Date retrait IE Validé a la DGDA",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_validation_ie_dgda_provincial_monusco",
    "label": "Numero validation  IE DGDA",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_depot_ie_valide_a_la_direction_provinciale_provincial_nv",
    "label": "Date depot IE validé a la Direction Provinciale",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_transmission_ie_valide_en_province_provincial_arrete",
    "label": "Date transmission IE validé en province",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_retrait_ie_valide_a_la_dgda_provincial_monusco",
    "label": "Date retrait IE Validé a la DGDA",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_nac_provincial_nv",
    "label": "Date NAC",
    "exo": "NV",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_depot_ie_valide_a_la_direction_provinciale_provincial_arrete",
    "label": "Date depot IE validé a la Direction Provinciale",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_transmission_ie_valide_en_province_provincial_monusco",
    "label": "Date transmission IE validé en province",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_nac_provincial_nv",
    "label": "Numero NAC",
    "exo": "NV",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_nac_provincial_arrete",
    "label": "Date NAC",
    "exo": "Arrete",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_depot_ie_valide_a_la_direction_provinciale_provincial_monusco",
    "label": "Date depot IE validé a la Direction Provinciale",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_nac_provincial_arrete",
    "label": "Numero NAC",
    "exo": "Arrete",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_nac_provincial_monusco",
    "label": "Date NAC",
    "exo": "MONUSCO",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_nac_provincial_monusco",
    "label": "Numero NAC",
    "exo": "MONUSCO",
    "inputType": "text",
    "procedure": "provincial"
  }
];

export const REGULARISATION_FIELDS: RegularisationFieldDef[] = [
  {
    "key": "numero_declaration",
    "label": "Numero Declaration",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_declaration",
    "label": "Date Declaration",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "date_validation_declaration",
    "label": "Date validation declaration",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_bulletin_de_liquidation",
    "label": "Numéro Bulletin de liquidation",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_bulletin_de_liquidation",
    "label": "Date Bulletin de liquidation",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "montant_bulletin_de_liquidation",
    "label": "Montant Bulletin de liquidation",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_paiement_bulletin_de_liquidation",
    "label": "Date paiement Bulletin de liquidation",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_quittance",
    "label": "Numero Quittance",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_quittance",
    "label": "Date Quittance",
    "inputType": "date",
    "procedure": "provincial"
  },
  {
    "key": "numero_bae",
    "label": "Numero BAE",
    "inputType": "text",
    "procedure": "provincial"
  },
  {
    "key": "date_bae",
    "label": "Date BAE",
    "inputType": "date",
    "procedure": "provincial"
  }
];

export function getPrededouanementFields(procedure: ProcedureType, titreExo: TitreExo): SuiviDouaneFieldDef[] {
  return PREDEDOUANEMENT_FIELDS.filter((f) => f.procedure === procedure && f.exo === titreExo);
}

/** Pourcentage de champs renseignés (valeur non vide), 0–100 */
export function fieldsFillProgressPercent(
  fields: Array<{ key: string }>,
  values: Record<string, string>
): number {
  if (fields.length === 0) return 0;
  const filled = fields.filter((f) => String(values[f.key] ?? '').trim()).length;
  return Math.round((filled / fields.length) * 100);
}

export type SuiviDouanePrededouanementData = {
  regime: RegimeImportation;
  procedure: ProcedureType;
  titreExo: TitreExo;
  /** true après enregistrement de la configuration (colonne gauche, onglet prédédouanement) */
  configSaved: boolean;
  values: Record<string, string>;
};

export type SuiviDouaneDedouanementData = {
  values: Record<string, string>;
};

export type SuiviDouaneRegularisationData = {
  values: Record<string, string>;
};

export type SuiviDouaneStored = {
  prededouanement?: SuiviDouanePrededouanementData;
  dedouanement?: SuiviDouaneDedouanementData;
  regularisation?: SuiviDouaneRegularisationData;
};

const TITRE_EXO_VALUES = ['IC', 'NV', 'Arrete', 'MONUSCO'] as const;

function parseRecord(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).map(([k, v]) => [k, String(v != null ? v : '')])
  );
}

function parseConfigBlock(raw: unknown): Pick<SuiviDouanePrededouanementData, 'regime' | 'procedure' | 'titreExo'> {
  const pr = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const regime = pr.regime === 'fulltax' ? 'fulltax' : 'exo';
  const procedure = pr.procedure === 'provincial' ? 'provincial' : 'capital';
  const titreRaw = String(pr.titreExo || 'IC');
  const titreExo = TITRE_EXO_VALUES.includes(titreRaw as TitreExo) ? (titreRaw as TitreExo) : 'IC';
  return { regime, procedure, titreExo };
}

export const defaultPrededouanement = (): SuiviDouanePrededouanementData => ({
  regime: 'exo',
  procedure: 'capital',
  titreExo: 'IC',
  configSaved: false,
  values: {},
});

export const defaultDedouanement = (): SuiviDouaneDedouanementData => ({
  values: {},
});

export const defaultRegularisation = (): SuiviDouaneRegularisationData => ({
  values: {},
});

export function parseSuiviDouane(raw: unknown): SuiviDouaneStored {
  if (raw == null || raw === '') return {};
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== 'object') return {};
  const o = parsed as Record<string, unknown>;
  const result: SuiviDouaneStored = {};

  if (o.prededouanement && typeof o.prededouanement === 'object') {
    const pr = o.prededouanement as Record<string, unknown>;
    const values = parseRecord(pr.values);
    const hadConfigFlag = 'configSaved' in pr;
    result.prededouanement = {
      ...parseConfigBlock(pr),
      configSaved: hadConfigFlag ? Boolean(pr.configSaved) : Object.keys(values).length > 0,
      values,
    };
  }

  if (o.regularisation && typeof o.regularisation === 'object') {
    const r = o.regularisation as Record<string, unknown>;
    result.regularisation = { values: parseRecord(r.values) };
  }

  if (o.dedouanement && typeof o.dedouanement === 'object') {
    const d = o.dedouanement as Record<string, unknown>;
    result.dedouanement = { values: parseRecord(d.values) };
  } else if (o.prededouanement && typeof o.prededouanement === 'object') {
    const pr = o.prededouanement as Record<string, unknown>;
    const legacyReg = parseRecord(pr.regularisation);
    if (Object.keys(legacyReg).length > 0) {
      result.dedouanement = { values: legacyReg };
    }
  }

  // Ancien format : régularisation stockée dans dedouanement
  if (!result.regularisation && result.dedouanement && Object.keys(result.dedouanement.values).length > 0) {
    result.regularisation = { values: { ...result.dedouanement.values } };
  }

  // Ancien format : configSaved sur dédouanement → migrer vers prédédouanement si besoin
  if (o.dedouanement && typeof o.dedouanement === 'object' && result.prededouanement) {
    const d = o.dedouanement as Record<string, unknown>;
    if (Boolean(d.configSaved) && !result.prededouanement.configSaved) {
      result.prededouanement = {
        ...parseConfigBlock(d),
        configSaved: true,
        values: result.prededouanement.values,
      };
    }
  }

  return result;
}

export function getSuiviDouaneProgressSummary(raw: unknown): { pre: number; ded: number; reg: number } {
  const { prededouanement: pre, dedouanement: ded, regularisation: reg } = parseSuiviDouane(raw);
  const regPct = fieldsFillProgressPercent(REGULARISATION_FIELDS, reg?.values ?? {});
  const dedPct = fieldsFillProgressPercent([], ded?.values ?? {});
  let prePct = 0;
  if (pre?.regime === 'exo' && pre.configSaved) {
    prePct = fieldsFillProgressPercent(
      getPrededouanementFields(pre.procedure, pre.titreExo),
      pre.values
    );
  }
  return { pre: prePct, ded: dedPct, reg: regPct };
}

/** Progression globale de l’onglet Douane (prédédouanement + régularisation). */
export function getSuiviDouaneOverallProgress(raw: unknown): number {
  const { pre, reg } = getSuiviDouaneProgressSummary(raw);
  return Math.round((pre + reg) / 2);
}