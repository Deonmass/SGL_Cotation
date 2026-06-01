export interface Bureau {
  id: string
  code: string
  nom: string
  created_at: string
  updated_at: string
}

export interface Service {
  id: string
  nom: string
  code: string
  created_at: string
  updated_at: string
}

export interface Dossier {
  id: string
  numero_dossier: string
  bureau_id: string
  service_id: string
  date_ouverture: string
  annee: number
  mois: string
  num_cotation: string | null
  montant_cotation: number
  created_at: string
  updated_at: string
  bureaux?: Bureau
  services?: Service
}

export interface ShippingDocument {
  id: string
  nom: string
  description: string | null
  created_at: string
  updated_at: string
}

export interface Agent {
  id: string
  nom: string
  email: string | null
  telephone: string | null
  bureau_id: string | null
  created_at: string
  updated_at: string
  bureaux?: Bureau
}

export interface Client {
  id: string
  nom: string
  email: string | null
  telephone: string | null
  adresse: string | null
  created_at: string
  updated_at: string
}
