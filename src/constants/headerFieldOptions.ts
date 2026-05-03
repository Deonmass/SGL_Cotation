export const HEADER_FIELD_TYPES = [
  'Zone de saisie',
  'Liste',
  'entier',
] as const;

export const HEADER_SPECIAL_OPTION_CHOICES = [
  'calcul CIF (valeur FOB+Assurance+fret)',
  'calcul cbm',
] as const;

const COUNTRY_LIST = [
  'Afghanistan', 'Afrique du Sud', 'Albanie', 'Algérie', 'Allemagne', 'Angola', 'Arabie Saoudite', 'Argentine',
  'Australie', 'Autriche', 'Belgique', 'Bénin', 'Botswana', 'Brésil', 'Burkina Faso', 'Burundi', 'Cameroun',
  'Canada', 'Chine', 'Congo', 'Corée du Sud', 'Côte d’Ivoire', 'Danemark', 'Égypte', 'Émirats arabes unis',
  'Espagne', 'États-Unis', 'Éthiopie', 'Finlande', 'France', 'Gabon', 'Ghana', 'Grèce', 'Guinée', 'Inde',
  'Indonésie', 'Irlande', 'Italie', 'Japon', 'Kenya', 'Maroc', 'Mexique', 'Mozambique', 'Namibie', 'Niger',
  'Nigeria', 'Norvège', 'Ouganda', 'Pakistan', 'Pays-Bas', 'Pologne', 'Portugal', 'Qatar', 'RDC',
  'Royaume-Uni', 'Rwanda', 'Sénégal', 'Singapour', 'Suède', 'Suisse', 'Tanzanie', 'Thaïlande', 'Togo',
  'Tunisie', 'Turquie', 'Zambie', 'Zimbabwe',
];

const AIRPORT_IATA_LIST = [
  'CDG - Paris Charles de Gaulle', 'ORY - Paris Orly', 'BRU - Brussels', 'LHR - London Heathrow',
  'AMS - Amsterdam Schiphol', 'FRA - Frankfurt', 'MAD - Madrid', 'JFK - New York JFK', 'LAX - Los Angeles',
  'ORD - Chicago O’Hare', 'ATL - Atlanta', 'YUL - Montreal', 'DXB - Dubai', 'DOH - Doha', 'SIN - Singapore',
  'HKG - Hong Kong', 'NRT - Tokyo Narita', 'ICN - Seoul Incheon', 'BKK - Bangkok Suvarnabhumi',
  'DEL - Delhi', 'BOM - Mumbai', 'ADD - Addis Ababa', 'NBO - Nairobi', 'CPT - Cape Town',
  'JNB - Johannesburg', 'LOS - Lagos', 'ABJ - Abidjan', 'DSS - Dakar', 'CMN - Casablanca',
  'FIH - Kinshasa Ndjili', 'FBM - Lubumbashi', 'NLA - Ndola', 'DAR - Dar es Salaam', 'KGL - Kigali',
  'EBB - Entebbe', 'TNR - Antananarivo',
];

const PORT_IATA_LIST = [
  'CNSHA - Shanghai', 'SGSIN - Singapore', 'NLRTM - Rotterdam', 'BEANR - Antwerp', 'DEHAM - Hamburg',
  'FRLEH - Le Havre', 'USLAX - Los Angeles', 'USNYC - New York', 'CNSZX - Shenzhen', 'CNNGB - Ningbo',
  'MYTPP - Tanjung Pelepas', 'AUMEL - Melbourne', 'JPTYO - Tokyo', 'AEDXB - Jebel Ali', 'INMUN - Mumbai',
  'MAPTM - Port Klang', 'IDJKT - Jakarta', 'ZADUR - Durban', 'EGFXT - Felixstowe', 'ESGOT - Gothenburg',
  'MZMPM - Maputo', 'TZDAR - Dar es Salaam', 'KEMBA - Mombasa', 'CODMT - Matadi', 'CDBNC - Boma',
  'CGLAD - Pointe-Noire', 'GHACC - Tema', 'SNDKR - Dakar', 'CIABJ - Abidjan', 'MACAS - Casablanca',
];

const SHIPPING_COMPANIES = [
  'MSC', 'Maersk', 'CMA CGM', 'COSCO Shipping', 'Hapag-Lloyd', 'ONE', 'Evergreen', 'Yang Ming', 'ZIM',
  'PIL', 'Wan Hai', 'HMM', 'SM Line', 'Sealand', 'Safmarine', 'Grimaldi Lines', 'Bolloré Logistics',
  'Delmas', 'NileDutch',
];

const AIRLINES = [
  'Air France', 'KLM', 'Lufthansa', 'Brussels Airlines', 'British Airways', 'Emirates', 'Qatar Airways',
  'Turkish Airlines', 'Ethiopian Airlines', 'Kenya Airways', 'Royal Air Maroc', 'EgyptAir', 'RwandAir',
  'South African Airways', 'TAAG Angola', 'Delta Air Lines', 'United Airlines', 'American Airlines',
  'Singapore Airlines', 'Cathay Pacific', 'Air China', 'Japan Airlines', 'All Nippon Airways',
];

const CUSTOMS_REGIMES = [
  'Mise a la consommation',
  'Taux plein',
  'Full taxe',
  'Transit',
  'Admission temporaire',
  'Exportation definitive',
  'Exportation temporaire',
  'Entrepot douanier',
  'Perfectionnement actif',
  'Perfectionnement passif',
  'Reimportation en l’etat',
  'Reexportation en l’etat',
  'Cabotage',
  'Franchise douaniere',
  'Exoneration',
];

const CURRENCY_LIST = [
  'USD - United States Dollar',
  'EUR - Euro',
  'GBP - Pound Sterling',
  'CHF - Swiss Franc',
  'JPY - Japanese Yen',
  'CNY - Chinese Yuan',
  'AED - UAE Dirham',
  'SAR - Saudi Riyal',
  'QAR - Qatari Riyal',
  'CAD - Canadian Dollar',
  'AUD - Australian Dollar',
  'NZD - New Zealand Dollar',
  'INR - Indian Rupee',
  'PKR - Pakistani Rupee',
  'MAD - Moroccan Dirham',
  'TND - Tunisian Dinar',
  'EGP - Egyptian Pound',
  'ZAR - South African Rand',
  'KES - Kenyan Shilling',
  'UGX - Ugandan Shilling',
  'RWF - Rwandan Franc',
  'TZS - Tanzanian Shilling',
  'XOF - CFA Franc BCEAO',
  'XAF - CFA Franc BEAC',
  'CDF - Congolese Franc',
  'BRL - Brazilian Real',
  'TRY - Turkish Lira',
  'SGD - Singapore Dollar',
  'HKD - Hong Kong Dollar',
];

export const HEADER_OPTION_LISTS: Record<string, { label: string; values: string[] }> = {
  list_pays: { label: 'Liste de pays', values: COUNTRY_LIST },
  list_iata_aeroports: { label: 'Liste IATA des aeroports du monde', values: AIRPORT_IATA_LIST },
  list_iata_ports: { label: 'Liste IATA/LOCODE des ports du monde', values: PORT_IATA_LIST },
  list_compagnie_maritime: { label: 'Liste de compagnie_maritime du monde', values: SHIPPING_COMPANIES },
  list_compagnie_aerienne: { label: 'Liste de compagnie_aerien du monde', values: AIRLINES },
  list_regime_douanier: { label: 'Liste de regime douanier', values: CUSTOMS_REGIMES },
  list_devise: { label: 'Liste de devise', values: CURRENCY_LIST },
};

export const HEADER_OPTION_LIST_CHOICES = Object.entries(HEADER_OPTION_LISTS).map(([key, value]) => ({
  key,
  label: value.label,
}));

export const getHeaderOptionValues = (optionKey?: string): string[] => {
  if (!optionKey) return [];
  return HEADER_OPTION_LISTS[optionKey]?.values || [];
};
