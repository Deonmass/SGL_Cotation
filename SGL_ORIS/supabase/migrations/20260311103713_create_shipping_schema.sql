/*
  # Create Shipping GL Database Schema

  ## Overview
  This migration creates the complete database schema for the SHIPPING GL application,
  including all necessary tables for managing shipping dossiers, bureaux, services,
  documents, agents, and clients.

  ## New Tables

  ### 1. bureaux (Offices)
  - `id` (uuid, primary key)
  - `code` (text, unique) - Office code (e.g., "01", "02", "03")
  - `nom` (text) - Office name (e.g., "Kinshasa", "Goma", "Lubumbashi")
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 2. services
  - `id` (uuid, primary key)
  - `nom` (text) - Service name (e.g., "Custom Clearance Import", "Air Freight")
  - `code` (text, unique) - Service code (e.g., "CCI", "AFR")
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 3. dossiers (Files/Cases)
  - `id` (uuid, primary key)
  - `numero_dossier` (text, unique) - File number (e.g., "CCI2025020001")
  - `bureau_id` (uuid, foreign key) - Reference to bureaux
  - `service_id` (uuid, foreign key) - Reference to services
  - `date_ouverture` (date) - Opening date
  - `annee` (integer) - Year
  - `mois` (text) - Month
  - `num_cotation` (text) - Quotation number
  - `montant_cotation` (numeric) - Quotation amount
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 4. shipping_documents
  - `id` (uuid, primary key)
  - `nom` (text) - Document name
  - `description` (text) - Document description
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 5. agents
  - `id` (uuid, primary key)
  - `nom` (text) - Agent full name
  - `email` (text, unique) - Agent email
  - `telephone` (text) - Agent phone number
  - `bureau_id` (uuid, foreign key) - Reference to bureaux
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 6. clients
  - `id` (uuid, primary key)
  - `nom` (text) - Client name
  - `email` (text) - Client email
  - `telephone` (text) - Client phone
  - `adresse` (text) - Client address
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ## Security
  - Enable Row Level Security (RLS) on all tables
  - Add policies for authenticated users to manage their data
*/

-- Create bureaux table
CREATE TABLE IF NOT EXISTS bureaux (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  nom text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create services table
CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  code text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create dossiers table
CREATE TABLE IF NOT EXISTS dossiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_dossier text UNIQUE NOT NULL,
  bureau_id uuid REFERENCES bureaux(id) ON DELETE CASCADE,
  service_id uuid REFERENCES services(id) ON DELETE CASCADE,
  date_ouverture date NOT NULL,
  annee integer NOT NULL,
  mois text NOT NULL,
  num_cotation text,
  montant_cotation numeric(15, 2) DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create shipping_documents table
CREATE TABLE IF NOT EXISTS shipping_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create agents table
CREATE TABLE IF NOT EXISTS agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  email text UNIQUE,
  telephone text,
  bureau_id uuid REFERENCES bureaux(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create clients table
CREATE TABLE IF NOT EXISTS clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  email text,
  telephone text,
  adresse text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE bureaux ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipping_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for bureaux
CREATE POLICY "Allow authenticated users to read bureaux"
  ON bureaux FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert bureaux"
  ON bureaux FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update bureaux"
  ON bureaux FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete bureaux"
  ON bureaux FOR DELETE
  TO authenticated
  USING (true);

-- Create RLS policies for services
CREATE POLICY "Allow authenticated users to read services"
  ON services FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert services"
  ON services FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update services"
  ON services FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete services"
  ON services FOR DELETE
  TO authenticated
  USING (true);

-- Create RLS policies for dossiers
CREATE POLICY "Allow authenticated users to read dossiers"
  ON dossiers FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert dossiers"
  ON dossiers FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update dossiers"
  ON dossiers FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete dossiers"
  ON dossiers FOR DELETE
  TO authenticated
  USING (true);

-- Create RLS policies for shipping_documents
CREATE POLICY "Allow authenticated users to read shipping_documents"
  ON shipping_documents FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert shipping_documents"
  ON shipping_documents FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update shipping_documents"
  ON shipping_documents FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete shipping_documents"
  ON shipping_documents FOR DELETE
  TO authenticated
  USING (true);

-- Create RLS policies for agents
CREATE POLICY "Allow authenticated users to read agents"
  ON agents FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert agents"
  ON agents FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update agents"
  ON agents FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete agents"
  ON agents FOR DELETE
  TO authenticated
  USING (true);

-- Create RLS policies for clients
CREATE POLICY "Allow authenticated users to read clients"
  ON clients FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert clients"
  ON clients FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update clients"
  ON clients FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete clients"
  ON clients FOR DELETE
  TO authenticated
  USING (true);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_dossiers_bureau_id ON dossiers(bureau_id);
CREATE INDEX IF NOT EXISTS idx_dossiers_service_id ON dossiers(service_id);
CREATE INDEX IF NOT EXISTS idx_dossiers_date_ouverture ON dossiers(date_ouverture);
CREATE INDEX IF NOT EXISTS idx_agents_bureau_id ON agents(bureau_id);

-- Insert sample data for bureaux
INSERT INTO bureaux (code, nom) VALUES
  ('01', 'Kinshasa'),
  ('02', 'Goma'),
  ('03', 'Lubumbashi')
ON CONFLICT (code) DO NOTHING;

-- Insert sample data for services
INSERT INTO services (code, nom) VALUES
  ('CCI', 'Custom Clearance Import'),
  ('AFR', 'Air Freight'),
  ('CCE', 'Custom Clearance Export'),
  ('SFR', 'Sea Freight')
ON CONFLICT (code) DO NOTHING;