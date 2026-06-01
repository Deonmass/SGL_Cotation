import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Edit2, Loader2, Plus, RefreshCw, Ruler, Search, Trash2, Users, X } from 'lucide-react';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import { supabase } from '../services/supabase';
import { useAuth } from '../contexts/AuthContext';
import { usePermission } from '../hooks/usePermission';
import AnimatedEmptyState from '../components/AnimatedEmptyState';
import unknownProfile from '../images/user.jpeg';
import { HEADER_FIELD_TYPES, HEADER_OPTION_LIST_CHOICES, HEADER_SPECIAL_OPTION_CHOICES, getHeaderOptionValues } from '../constants/headerFieldOptions';

interface ConfigurationsPageProps {
  activeMenu?: string;
  menuTitle?: string;
}

interface FieldConfig {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'boolean' | 'select';
  required?: boolean;
  readOnly?: boolean;
}

interface EntityConfig {
  table: string;
  title: string;
  fields: FieldConfig[];
  searchFields: string[];
}

type GenericRow = Record<string, any>;

const countries = [
  { name: 'Afghanistan', code: 'AF' }, { name: 'Afrique du Sud', code: 'ZA' }, { name: 'Albanie', code: 'AL' },
  { name: 'Algérie', code: 'DZ' }, { name: 'Allemagne', code: 'DE' }, { name: 'Angola', code: 'AO' },
  { name: 'Arabie Saoudite', code: 'SA' }, { name: 'Argentine', code: 'AR' }, { name: 'Australie', code: 'AU' },
  { name: 'Autriche', code: 'AT' }, { name: 'Belgique', code: 'BE' }, { name: 'Bénin', code: 'BJ' },
  { name: 'Botswana', code: 'BW' }, { name: 'Brésil', code: 'BR' }, { name: 'Burkina Faso', code: 'BF' },
  { name: 'Burundi', code: 'BI' }, { name: 'Cameroun', code: 'CM' }, { name: 'Canada', code: 'CA' },
  { name: 'Chine', code: 'CN' }, { name: 'Congo', code: 'CG' }, { name: 'Côte d’Ivoire', code: 'CI' },
  { name: 'Danemark', code: 'DK' }, { name: 'Égypte', code: 'EG' }, { name: 'Espagne', code: 'ES' },
  { name: 'États-Unis', code: 'US' }, { name: 'France', code: 'FR' }, { name: 'Gabon', code: 'GA' },
  { name: 'Ghana', code: 'GH' }, { name: 'Guinée', code: 'GN' }, { name: 'Inde', code: 'IN' },
  { name: 'Italie', code: 'IT' }, { name: 'Japon', code: 'JP' }, { name: 'Kenya', code: 'KE' },
  { name: 'Maroc', code: 'MA' }, { name: 'Mozambique', code: 'MZ' }, { name: 'Namibie', code: 'NA' },
  { name: 'Niger', code: 'NE' }, { name: 'Nigeria', code: 'NG' }, { name: 'Norvège', code: 'NO' },
  { name: 'Ouganda', code: 'UG' }, { name: 'Pays-Bas', code: 'NL' }, { name: 'Pologne', code: 'PL' },
  { name: 'Portugal', code: 'PT' }, { name: 'RDC', code: 'CD' }, { name: 'Congo Kinshasa', code: 'CD' }, { name: 'COD', code: 'CD' }, { name: 'Royaume-Uni', code: 'GB' },
  { name: 'Rwanda', code: 'RW' }, { name: 'Sénégal', code: 'SN' }, { name: 'Suède', code: 'SE' },
  { name: 'Suisse', code: 'CH' }, { name: 'Tanzanie', code: 'TZ' }, { name: 'Togo', code: 'TG' },
  { name: 'Tunisie', code: 'TN' }, { name: 'Turquie', code: 'TR' }, { name: 'Zambie', code: 'ZM' },
  { name: 'Zimbabwe', code: 'ZW' },
];

const getCountryCode = (countryName?: string) => {
  if (!countryName) return '';
  const country = countries.find((c) => c.name.toLowerCase() === countryName.toLowerCase());
  if (!country) return '';
  return country.code.toLowerCase();
};

const configByMenu: Record<string, EntityConfig> = {
  'config-regions': {
    table: 'regions',
    title: 'Regions',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'ville', label: 'Ville' },
      { key: 'adresse', label: 'Adresse' },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'ville', 'adresse', 'created_by'],
  },
  'config-services': {
    table: 'services',
    title: 'Services',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Nom', required: true },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['code', 'name', 'created_by'],
  },
  'config-ports': {
    table: 'ports',
    title: 'Ports',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'pays', label: 'Pays' },
      { key: 'ville', label: 'Ville' },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'pays', 'ville', 'created_by'],
  },
  'config-points-entree': {
    table: 'points_entree',
    title: "Points d'entree",
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'ville', label: 'Ville' },
      { key: 'region', label: 'Region' },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'ville', 'region', 'created_by'],
  },
  'config-bureau-douane': {
    table: 'bureau_douane',
    title: 'Bureau douane',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'region', label: 'Region' },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'region', 'created_by'],
  },
  'config-entrepot-aeroportuaire': {
    table: 'entrepot_aeroportuaire',
    title: 'Entrepôt sous douane',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'mode de transport', label: 'Mode transport', type: 'select' },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'mode de transport', 'created_by'],
  },
  'config-terminaux': {
    table: 'terminaux',
    title: 'Terminaux',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'mode_transport', label: 'Mode transport', type: 'select' },
      { key: 'point_entree', label: "Point d'entree", type: 'select' },
      { key: 'region', label: 'Region', type: 'select' },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'mode_transport', 'point_entree', 'region', 'created_by'],
  },
  'config-compagnie-aerienne': {
    table: 'compagnie_aerienne',
    title: 'Compagnie aerienne',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'created_by'],
  },
  'config-lignes-maritimes': {
    table: 'lignes_maritimes',
    title: 'Lignes maritimes',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'created_by'],
  },
  'config-shipping-documents': {
    table: 'shipping_documents',
    title: 'Shipping documents',
    fields: [
      { key: 'designation', label: 'Désignation', required: true },
      { key: 'mode_transport', label: 'Modes de transport', type: 'select', required: true },
      { key: 'created_by', label: 'Créé par' },
    ],
    searchFields: ['designation', 'mode_transport', 'created_by'],
  },
  'config-cotation-headers': {
    table: 'headers',
    title: 'Header',
    fields: [
      { key: 'designation_fr', label: 'Designation FR', required: true },
      { key: 'designation_en', label: 'Designation EN' },
      { key: 'Mode transport', label: 'Mode transport', type: 'select' },
      { key: 'service', label: 'Service', type: 'select' },
      { key: 'Type du champs', label: 'Type du champs', required: true, type: 'select' },
      { key: 'option', label: 'Option', type: 'select' },
      { key: 'ordre', label: 'Ordre', type: 'number' },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation_fr', 'designation_en', 'Mode transport', 'service', 'Type du champs', 'option', 'ordre', 'created_by'],
  },
  'config-cotation-type-conteneur': {
    table: 'type de conteneur',
    title: 'Type de conteneur',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'creeted_by', label: 'Cree par', readOnly: true },
      { key: 'creeted_at', label: 'Cree le', readOnly: true },
      { key: 'updated', label: 'Mis a jour le', readOnly: true },
    ],
    searchFields: ['designation', 'creeted_by', 'creeted_at', 'updated'],
  },
  'config-cotation-type-notes': {
    table: 'note_type',
    title: 'Type de notes',
    fields: [
      { key: 'Type_fr', label: 'Type FR', required: true },
      { key: 'Type_eng', label: 'Type ENG' },
      { key: 'created_at', label: 'Cree le', readOnly: true },
      { key: 'updated', label: 'Mis a jour le', readOnly: true },
    ],
    searchFields: ['Type_fr', 'Type_eng', 'created_at', 'updated'],
  },
  'config-cotation-code-additionnel': {
    table: 'Code_additionnel',
    title: 'Code additionnel',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'creeted_by', label: 'Cree par', readOnly: true },
      { key: 'creeted_at', label: 'Cree le', readOnly: true },
      { key: 'updated', label: 'Mis a jour le', readOnly: true },
    ],
    searchFields: ['designation', 'creeted_by', 'creeted_at', 'updated'],
  },
  'config-cotation-notes': {
    table: 'notes',
    title: 'Notes',
    fields: [
      { key: 'Code additionnel', label: 'Code additionnel', required: true, type: 'select' },
      { key: 'Mode transport', label: 'Mode transport', type: 'select' },
      { key: 'Type', label: 'Type', type: 'select' },
      { key: 'Note_fr', label: 'Note FR' },
      { key: 'Note_eng', label: 'Note ENG' },
      { key: 'created_at', label: 'Cree le', readOnly: true },
      { key: 'updated', label: 'Mis a jour le', readOnly: true },
    ],
    searchFields: ['Code additionnel', 'Mode transport', 'Type', 'Note_fr', 'Note_eng', 'created_at', 'updated'],
  },
  'config-transporteurs': {
    table: 'transporteurs',
    title: 'Transporteurs',
    fields: [
      { key: 'designation', label: 'Designation', required: true },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['designation', 'created_by'],
  },
  'config-clients': {
    table: 'clients',
    title: 'Clients',
    fields: [
      { key: 'nom', label: 'Nom', required: true },
      { key: 'pays_sige', label: 'Pays siege' },
      { key: 'categorie', label: 'Categorie', type: 'select' },
      { key: 'statut', label: 'Statut', type: 'boolean' },
      { key: 'adresse_facturation', label: 'Adresse' },
    ],
    searchFields: ['nom', 'pays_sige', 'categorie', 'adresse_facturation'],
  },
  'labels-uom': {
    table: 'uom',
    title: 'UOM',
    fields: [
      { key: 'uom', label: 'UOM', required: true },
      { key: 'symbole', label: 'Symbole', required: true },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['uom', 'symbole', 'created_by'],
  },
  'labels-libelles': {
    table: 'libelle',
    title: 'Libelles',
    fields: [
      { key: 'charge', label: 'Charge', required: true },
      { key: 'charge_eng', label: 'Charge (ENG)' },
      { key: 'uom', label: 'UOM', type: 'select' },
      { key: 'montant_achat', label: 'Montant achat', type: 'number' },
      { key: 'montant_vente', label: 'Montant vente', type: 'number' },
      { key: 'mode_transport', label: 'Mode transport', type: 'select' },
      { key: 'mouvement', label: 'Mouvement', type: 'select' },
      { key: 'Categorie', label: 'Categorie', type: 'select' },
      { key: 'linkedheader', label: 'Header lié', type: 'select' },
      { key: 'tva', label: 'TVA', type: 'boolean' },
      { key: 'terminaux_ids', label: 'Terminal', type: 'select' },
      { key: 'created_by', label: 'Cree par', readOnly: true },
    ],
    searchFields: ['charge', 'charge_eng', 'uom', 'mode_transport', 'mouvement', 'Categorie', 'linkedheader', 'created_by', 'terminaux_ids'],
  },
};

const defaultMenuText: Record<string, string> = {
  configurations: 'Selectionnez un sous-menu dans la section Configuration.',
  'labels-management': 'Selectionnez un sous-menu dans la section Gestion des libelles.',
};

const SHIPPING_DOC_MODE_OPTIONS = [
  { value: 'aerien' as const, label: 'aerien' },
  { value: 'maritime' as const, label: 'maritime' },
  { value: 'routier' as const, label: 'routier' },
];

export default function ConfigurationsPage({ activeMenu = 'configurations', menuTitle = 'Configurations' }: ConfigurationsPageProps) {
  const { agent } = useAuth();
  const { canCreate, canEdit, canDelete, canView, hasPermission } = usePermission();
  const [rows, setRows] = useState<GenericRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<GenericRow | null>(null);
  const [formData, setFormData] = useState<GenericRow>({});
  const [saving, setSaving] = useState(false);
  const [selectedLibelleModes, setSelectedLibelleModes] = useState<string[]>([]);
  const [selectedShippingDocModes, setSelectedShippingDocModes] = useState<string[]>([]);
  const [shippingDocAgentOptions, setShippingDocAgentOptions] = useState<Array<{ Nom?: string | null; email?: string | null }>>([]);

  const [clientCategories, setClientCategories] = useState<string[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryRows, setCategoryRows] = useState<GenericRow[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryInput, setCategoryInput] = useState('');
  const [editingCategory, setEditingCategory] = useState<GenericRow | null>(null);

  const [showPocModal, setShowPocModal] = useState(false);
  const [selectedClient, setSelectedClient] = useState<GenericRow | null>(null);
  const [pocRows, setPocRows] = useState<GenericRow[]>([]);
  const [pocSearch, setPocSearch] = useState('');
  const [pocForm, setPocForm] = useState<GenericRow>({});
  const [editingPoc, setEditingPoc] = useState<GenericRow | null>(null);
  const [pocsByClient, setPocsByClient] = useState<Record<number, GenericRow[]>>({});
  const [expandedClients, setExpandedClients] = useState<Record<number, boolean>>({});
  const [contextMenu, setContextMenu] = useState<{ row: GenericRow; x: number; y: number } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const [selectedPocDetails, setSelectedPocDetails] = useState<GenericRow | null>(null);
  const [isPocDetailsEditMode, setIsPocDetailsEditMode] = useState(false);
  const [pocDetailsForm, setPocDetailsForm] = useState<GenericRow>({});
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [uomOptions, setUomOptions] = useState<string[]>([]);
  const [libelleCategories, setLibelleCategories] = useState<string[]>([]);
  const [terminauxOptions, setTerminauxOptions] = useState<Array<{ id: number; designation: string; mode_transport?: string }>>([]);
  const [headerLinkOptions, setHeaderLinkOptions] = useState<Array<{ designation: string; mode_transport?: string }>>([]);
  const [showLibelleCategoryModal, setShowLibelleCategoryModal] = useState(false);
  const [libelleCategoryRows, setLibelleCategoryRows] = useState<GenericRow[]>([]);
  const [libelleCategorySearch, setLibelleCategorySearch] = useState('');
  const [libelleCategoryInput, setLibelleCategoryInput] = useState('');
  const [libelleCategoryEngInput, setLibelleCategoryEngInput] = useState('');
  const [libelleCategoryTypeInput, setLibelleCategoryTypeInput] = useState('Débours');
  const [editingLibelleCategory, setEditingLibelleCategory] = useState<GenericRow | null>(null);
  const [showUomModal, setShowUomModal] = useState(false);
  const [uomRows, setUomRows] = useState<GenericRow[]>([]);
  const [uomSearch, setUomSearch] = useState('');
  const [uomInput, setUomInput] = useState('');
  const [uomSymbolInput, setUomSymbolInput] = useState('');
  const [editingUom, setEditingUom] = useState<GenericRow | null>(null);
  const [showTypeNotesModal, setShowTypeNotesModal] = useState(false);
  const [typeNotesRows, setTypeNotesRows] = useState<GenericRow[]>([]);
  const [typeNotesSearch, setTypeNotesSearch] = useState('');
  const [typeNoteFrInput, setTypeNoteFrInput] = useState('');
  const [typeNoteEngInput, setTypeNoteEngInput] = useState('');
  const [editingTypeNote, setEditingTypeNote] = useState<GenericRow | null>(null);
  const [noteEntries, setNoteEntries] = useState<Array<{ designation_fr: string; designation_eng: string }>>([
    { designation_fr: '', designation_eng: '' },
  ]);
  const [headerEntries, setHeaderEntries] = useState<
    Array<{ designation_fr: string; designation_en: string; type_du_champs: string; option: string; ordre: string }>
  >([
    { designation_fr: '', designation_en: '', type_du_champs: 'Zone de saisie', option: '', ordre: '1' },
  ]);
  const [typeNoteEntries, setTypeNoteEntries] = useState<Array<{ designation_fr: string; designation_eng: string }>>([
    { designation_fr: '', designation_eng: '' },
  ]);
  const [sortKey, setSortKey] = useState<string>('id');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [expandedLibelleCategories, setExpandedLibelleCategories] = useState<Record<string, boolean>>({});
  const [libelleModeFilter, setLibelleModeFilter] = useState('');
  const [libelleMovementFilter, setLibelleMovementFilter] = useState('');
  const [libelleTerminalFilter, setLibelleTerminalFilter] = useState('');
  const [terminalPointEntreeOptions, setTerminalPointEntreeOptions] = useState<string[]>([]);
  const [terminalRegionOptions, setTerminalRegionOptions] = useState<string[]>([]);
  const [regionOptions, setRegionOptions] = useState<string[]>([]);
  const [pointsEntreeOptions, setPointsEntreeOptions] = useState<string[]>([]);
  const [serviceOptions, setServiceOptions] = useState<string[]>([]);
  const [noteTypeOptions, setNoteTypeOptions] = useState<string[]>([]);
  const [codeAdditionnelOptions, setCodeAdditionnelOptions] = useState<string[]>([]);
  const headerOptionChoices = useMemo(
    () => [
      ...HEADER_OPTION_LIST_CHOICES,
      { key: 'list_terminaux', label: 'Liste des terminaux' },
    ],
    []
  );

  const entity = configByMenu[activeMenu];
  const permissionKey = activeMenu.startsWith('config-') || activeMenu.startsWith('labels-') ? activeMenu : 'paramettre';
  const canCreateRow = canCreate(permissionKey) || canCreate('paramettre');
  const canEditRow = canEdit(permissionKey) || canEdit('paramettre');
  const canDeleteRow = canDelete(permissionKey) || canDelete('paramettre');
  const canCreateInCurrentPage =
    canCreateRow ||
    entity?.table === 'libelle' ||
    ((activeMenu.startsWith('config-') || activeMenu.startsWith('labels-')) && canView('paramettre'));
  const canExportLibelle = entity?.table === 'libelle' && (hasPermission('labels-libelles', 'exporter') || hasPermission('paramettre', 'exporter') || canView('paramettre') || canView('labels-libelles'));
  const canAddRegion = canCreate('config-regions') || canCreate('paramettre');
  const canAddPointEntree = canCreate('config-points-entree') || canCreate('paramettre');
  const canAddTerminal = canCreate('config-terminaux') || canCreate('paramettre');
  const canAddUom = canCreate('labels-uom') || canCreate('paramettre');
  const canAddLibelleCategory = canCreate('labels-libelles') || canCreate('paramettre');
  const canAddCodeAdditionnel = canCreate('config-cotation-code-additionnel') || canCreate('paramettre');
  const defaultText = defaultMenuText[activeMenu] || 'Selectionnez un sous-menu.';
  const isCotationNoteTable = entity?.table === 'notes';
  const isHeadersTable = entity?.table === 'headers';
  const genericVisibleFields = useMemo(() => {
    if (!entity) return [] as FieldConfig[];
    return entity.fields.filter((field) => {
      if (entity.table === 'terminaux' && field.key === 'created_by') return false;
      if (entity.table === 'notes' && (field.key === 'creeted_by' || field.key === 'updated')) return false;
      if (entity.table === 'headers' && field.key === 'created_by') return false;
      return true;
    });
  }, [entity]);
  const hasInlineActionsInGenericTable =
    (canEditRow || canDeleteRow) &&
    entity?.table !== 'terminaux' &&
    entity?.table !== 'notes' &&
    entity?.table !== 'headers';
  const effectiveLibelleModes = editingRow
    ? [String(formData.mode_transport || '').trim()].filter(Boolean)
    : selectedLibelleModes;

  const loadClientCategories = async () => {
    const { data, error } = await supabase.from('clients_categorie').select('id, nom').order('nom', { ascending: true });
    if (error) return;
    setCategoryRows(data || []);
    setClientCategories((data || []).map((item: any) => String(item.nom)));
  };

  const loadLibelleDependencies = async () => {
    const [{ data: uomData }, { data: categoriesData }, { data: terminauxData }, { data: headersData }] = await Promise.all([
      supabase.from('uom').select('id, uom, symbole').order('uom', { ascending: true }),
      supabase.from('categorie_libelle').select('id, categorie, categorie_eng, type').order('categorie', { ascending: true }),
      supabase.from('terminaux').select('id, designation, mode_transport').order('designation', { ascending: true }),
      supabase.from('headers').select('designation_fr, designation_en, "Mode transport"').order('designation_fr', { ascending: true }),
    ]);

    setUomRows(uomData || []);
    setUomOptions((uomData || []).map((item: any) => String(item.uom)));
    setLibelleCategoryRows(categoriesData || []);
    setLibelleCategories((categoriesData || []).map((item: any) => String(item.categorie)));
    setTerminauxOptions((terminauxData || []).map((item: any) => ({
      id: Number(item.id),
      designation: String(item.designation || `Terminal #${item.id}`),
      mode_transport: String(item.mode_transport || ''),
    })));
    setHeaderLinkOptions((headersData || [])
      .map((item: any) => ({
        designation: String(item.designation_fr || item.designation_en || '').trim(),
        mode_transport: String(item['Mode transport'] || '').trim(),
      }))
      .filter((item: { designation: string }) => Boolean(item.designation)));
  };

  const loadTerminalDependencies = async () => {
    const [{ data: pointsEntreeData }, { data: regionsData }] = await Promise.all([
      supabase.from('points_entree').select('designation').order('designation', { ascending: true }),
      supabase.from('regions').select('designation').order('designation', { ascending: true }),
    ]);
    setTerminalPointEntreeOptions((pointsEntreeData || []).map((item: any) => String(item.designation)).filter(Boolean));
    setTerminalRegionOptions((regionsData || []).map((item: any) => String(item.designation)).filter(Boolean));
  };

  const loadRegionOptions = async () => {
    const { data } = await supabase.from('regions').select('designation').order('designation', { ascending: true });
    setRegionOptions((data || []).map((item: any) => String(item.designation)).filter(Boolean));
  };

  const loadPointsEntreeOptions = async () => {
    const { data } = await supabase.from('points_entree').select('designation').order('designation', { ascending: true });
    setPointsEntreeOptions((data || []).map((item: any) => String(item.designation)).filter(Boolean));
  };

  const loadServiceOptions = async () => {
    const { data } = await supabase.from('services').select('name').order('name', { ascending: true });
    setServiceOptions((data || []).map((item: any) => String(item.name)).filter(Boolean));
  };

  const loadHeaderTerminalOptions = async () => {
    const { data } = await supabase.from('terminaux').select('id, designation, mode_transport').order('designation', { ascending: true });
    setTerminauxOptions((data || []).map((item: any) => ({
      id: Number(item.id),
      designation: String(item.designation || `Terminal #${item.id}`),
      mode_transport: String(item.mode_transport || ''),
    })));
  };

  const loadNoteTypeOptions = async () => {
    const { data: typeNotesData } = await supabase
      .from('note_type')
      .select('Type_fr')
      .order('Type_fr', { ascending: true });
    const codeAdditionnelData = getHeaderOptionValues('list_regime_douanier');
    setNoteTypeOptions((typeNotesData || []).map((item: any) => String(item.Type_fr)).filter(Boolean));
    setCodeAdditionnelOptions(Array.from(new Set((codeAdditionnelData || []).map((item) => String(item).trim()).filter(Boolean))));
  };

  const loadPocsByClient = async (clientRows: GenericRow[]) => {
    if (!clientRows.length) {
      setPocsByClient({});
      return;
    }
    const ids = clientRows.map((row) => row.id);
    const { data, error } = await supabase.from('client_poc').select('*').in('id_client', ids).order('id', { ascending: false });
    if (error) {
      setPocsByClient({});
      return;
    }
    const grouped: Record<number, GenericRow[]> = {};
    (data || []).forEach((poc: any) => {
      const clientId = Number(poc.id_client);
      if (!grouped[clientId]) grouped[clientId] = [];
      grouped[clientId].push(poc);
    });
    setPocsByClient(grouped);
  };

  useEffect(() => {
    if (!entity) return;
    const loadData = async () => {
      setLoading(true);
      const orderKey = entity.table === 'notes' ? 'Id' : 'id';
      const { data, error } = await supabase.from(entity.table).select('*').order(orderKey, { ascending: false });
      if (error) {
        Swal.fire('Erreur', `Chargement impossible: ${error.message}`, 'error');
        setRows([]);
      } else {
        const nextRows =
          entity.table === 'notes'
            ? (data || []).map((row: any) => ({ ...row, id: row.id ?? row.Id }))
            : (data || []);
        setRows(nextRows);
        if (entity.table === 'clients') {
          await loadPocsByClient(nextRows);
        }
      }
      setLoading(false);
    };
    void loadData();
  }, [entity, refreshTick]);

  useEffect(() => {
    if (entity?.table === 'clients') {
      void loadClientCategories();
    }
    if (entity?.table === 'libelle') {
      void loadLibelleDependencies();
    }
    if (entity?.table === 'terminaux') {
      void loadTerminalDependencies();
    }
    if (entity?.table === 'points_entree') {
      void loadRegionOptions();
    }
    if (entity?.table === 'bureau_douane') {
      void loadRegionOptions();
    }
    if (entity?.table === 'headers') {
      void loadServiceOptions();
      void loadHeaderTerminalOptions();
    }
    if (entity?.table === 'notes') {
      void loadNoteTypeOptions();
    }
  }, [entity?.table]);

  useEffect(() => {
    if (!isModalOpen || entity?.table !== 'shipping_documents') return;
    void (async () => {
      const { data, error } = await supabase.from('AGENTS').select('Nom, email').order('Nom', { ascending: true });
      if (!error && data) setShippingDocAgentOptions(data);
    })();
  }, [isModalOpen, entity?.table]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!contextMenuRef.current) return;
      if (!contextMenuRef.current.contains(event.target as Node)) {
        setContextMenu(null);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    if (!selectedPocDetails) return;
    setPocDetailsForm({
      nom_complet: selectedPocDetails.nom_complet || '',
      email: selectedPocDetails.email || '',
      contact: selectedPocDetails.contact || '',
      fonction: selectedPocDetails.fonction || '',
      id_client: selectedPocDetails.id_client || '',
    });
    setIsPocDetailsEditMode(false);
  }, [selectedPocDetails]);

  const filteredRows = useMemo(() => {
    if (!entity) return [];
    const q = search.trim().toLowerCase();
    const searchedRows = !q
      ? rows
      : rows.filter((row) => entity.searchFields.some((field) => String(row[field] ?? '').toLowerCase().includes(q)));

    if (entity.table !== 'libelle') return searchedRows;

    return searchedRows.filter((row) => {
      const terminalIds = getLibelleTerminalIds(row);
      const byMode = !libelleModeFilter || String(row.mode_transport || '') === libelleModeFilter;
      const byMovement = !libelleMovementFilter || String(row.mouvement || '') === libelleMovementFilter;
      const byTerminal = !libelleTerminalFilter || terminalIds.includes(Number(libelleTerminalFilter));
      return byMode && byMovement && byTerminal;
    });
  }, [rows, search, entity, libelleModeFilter, libelleMovementFilter, libelleTerminalFilter]);

  const sortedRows = useMemo(() => {
    const list = [...filteredRows];
    if (!sortKey) return list;
    list.sort((a, b) => {
      const aValue = a[sortKey];
      const bValue = b[sortKey];
      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return sortDirection === 'asc' ? -1 : 1;
      if (bValue == null) return sortDirection === 'asc' ? 1 : -1;
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
      }
      const aText = String(aValue).toLowerCase();
      const bText = String(bValue).toLowerCase();
      if (aText < bText) return sortDirection === 'asc' ? -1 : 1;
      if (aText > bText) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [filteredRows, sortKey, sortDirection]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categoryRows;
    return categoryRows.filter((row) => String(row.nom ?? '').toLowerCase().includes(q));
  }, [categoryRows, categorySearch]);

  const filteredPocRows = useMemo(() => {
    const q = pocSearch.trim().toLowerCase();
    if (!q) return pocRows;
    return pocRows.filter((row) =>
      `${row.nom_complet ?? ''} ${row.email ?? ''} ${row.contact ?? ''} ${row.fonction ?? ''}`.toLowerCase().includes(q)
    );
  }, [pocRows, pocSearch]);

  const filteredLibelleCategories = useMemo(() => {
    const q = libelleCategorySearch.trim().toLowerCase();
    if (!q) return libelleCategoryRows;
    return libelleCategoryRows.filter((row) =>
      String(row.categorie ?? '').toLowerCase().includes(q) ||
      String(row.categorie_eng ?? '').toLowerCase().includes(q)
    );
  }, [libelleCategoryRows, libelleCategorySearch]);

  const filteredUomRows = useMemo(() => {
    const q = uomSearch.trim().toLowerCase();
    if (!q) return uomRows;
    return uomRows.filter((row) => `${row.uom ?? ''} ${row.symbole ?? ''}`.toLowerCase().includes(q));
  }, [uomRows, uomSearch]);

  const filteredTypeNotesRows = useMemo(() => {
    const q = typeNotesSearch.trim().toLowerCase();
    if (!q) return typeNotesRows;
    return typeNotesRows.filter((row) =>
      `${row.Type_fr ?? ''} ${row.Type_eng ?? ''}`.toLowerCase().includes(q)
    );
  }, [typeNotesRows, typeNotesSearch]);

  const openCreate = () => {
    if (!entity || !canCreateInCurrentPage) return;
    const initialData: GenericRow = {};
    entity.fields.forEach((field) => {
      if (field.key === 'terminaux_ids') initialData[field.key] = [];
      else if (field.type === 'boolean') initialData[field.key] = true;
      else initialData[field.key] = '';
    });
    if (entity.table === 'shipping_documents') {
      initialData.created_by = String(agent?.Nom || agent?.email || '').trim();
    }
    setEditingRow(null);
    setFormData(initialData);
    setSelectedLibelleModes([]);
    setSelectedShippingDocModes([]);
    if (entity.table === 'notes') {
      setNoteEntries([{ designation_fr: '', designation_eng: '' }]);
    }
    if (entity.table === 'headers') {
      setHeaderEntries([{ designation_fr: '', designation_en: '', type_du_champs: 'Zone de saisie', option: '', ordre: '1' }]);
    }
    setIsModalOpen(true);
  };

  const openEdit = (row: GenericRow) => {
    if (!entity || !canEditRow) return;
    const nextData: GenericRow = {};
    entity.fields.forEach((field) => {
      if (field.key === 'terminaux_ids') nextData[field.key] = getLibelleTerminalIds(row);
      else if (field.type === 'boolean') nextData[field.key] = Boolean(row[field.key]);
      else nextData[field.key] = row[field.key] ?? '';
    });
    setEditingRow(row);
    setFormData(nextData);
    setSelectedLibelleModes([]);
    setSelectedShippingDocModes([]);
    if (entity.table === 'notes') {
      setNoteEntries([
        {
          designation_fr: String(row.Note_fr || ''),
          designation_eng: String(row.Note_eng || ''),
        },
      ]);
    }
    if (entity.table === 'headers') {
      setHeaderEntries([
        {
          designation_fr: String(row.designation_fr || ''),
          designation_en: String(row.designation_en || ''),
          type_du_champs: String(row['Type du champs'] || 'Zone de saisie'),
          option: String(row.option || ''),
          ordre: String(row.ordre ?? ''),
        },
      ]);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingRow(null);
    setFormData({});
    setSelectedLibelleModes([]);
    setSelectedShippingDocModes([]);
    setNoteEntries([{ designation_fr: '', designation_eng: '' }]);
    setHeaderEntries([{ designation_fr: '', designation_en: '', type_du_champs: 'Zone de saisie', option: '', ordre: '1' }]);
  };

  const resetFilters = () => {
    setSearch('');
    setLibelleModeFilter('');
    setLibelleMovementFilter('');
    setLibelleTerminalFilter('');
    setRefreshTick((prev) => prev + 1);
  };

  const handleDelete = async (row: GenericRow) => {
    if (!entity || !canDeleteRow) return;
    const result = await Swal.fire({
      title: 'Supprimer cette ligne ?',
      text: 'Cette action est irreversible.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
      confirmButtonColor: '#dc2626',
    });
    if (!result.isConfirmed) return;
    const deleteKey = entity.table === 'notes' ? 'Id' : 'id';
    const deleteValue = entity.table === 'notes' ? (row.Id ?? row.id) : row.id;
    const { error } = await supabase.from(entity.table).delete().eq(deleteKey, deleteValue);
    if (error) return Swal.fire('Erreur', error.message, 'error');
    setRows((prev) => prev.filter((item) => (entity.table === 'notes' ? (item.Id ?? item.id) !== deleteValue : item.id !== deleteValue)));
  };

  const saveRow = async () => {
    if (!entity) return;
    if (entity.table === 'shipping_documents' && !editingRow) {
      if (selectedShippingDocModes.length === 0) {
        return Swal.fire('Champ requis', 'Cochez au moins un mode de transport (aerien, maritime ou routier).', 'warning');
      }
    }
    for (const field of entity.fields) {
      const isHandledByBatchTable =
        !editingRow &&
        (
          (entity.table === 'notes' && (field.key === 'Note_fr' || field.key === 'Note_eng')) ||
          (
            entity.table === 'headers' &&
            (field.key === 'designation_fr' || field.key === 'designation_en' || field.key === 'Type du champs' || field.key === 'option' || field.key === 'ordre')
          )
        );
      if (isHandledByBatchTable) continue;
      if (
        !editingRow &&
        entity.table === 'libelle' &&
        field.key === 'mode_transport' &&
        selectedLibelleModes.length > 0
      ) {
        continue;
      }
      if (!editingRow && entity.table === 'shipping_documents' && field.key === 'mode_transport') {
        continue;
      }
      if (field.required && !String(formData[field.key] ?? '').trim()) {
        Swal.fire('Champ requis', `${field.label} est obligatoire.`, 'warning');
        return;
      }
    }
    setSaving(true);
    const payload: GenericRow = {};
    entity.fields.forEach((field) => {
      if (field.readOnly) return;
      if (!editingRow && entity.table === 'shipping_documents' && field.key === 'mode_transport') {
        return;
      }
      const rawValue = formData[field.key];
      if (field.key === 'terminaux_ids') {
        const ids = Array.isArray(rawValue)
          ? rawValue.map((v) => Number(v)).filter((v) => Number.isFinite(v))
          : [];
        payload[field.key] = ids;
        if (entity.table === 'libelle') {
          payload.terminaux_id_text = ids.length > 0 ? JSON.stringify(ids) : null;
        }
        return;
      }
      if (field.type === 'number') payload[field.key] = rawValue === '' || rawValue == null ? null : Number(rawValue);
      else payload[field.key] = rawValue === '' ? null : rawValue;
    });
    if ('created_by' in (rows[0] || {}) || entity.fields.some((f) => f.key === 'created_by')) {
      if (entity.table === 'shipping_documents') {
        const fromForm = String(formData.created_by ?? '').trim();
        payload.created_by = fromForm || agent?.email || agent?.Nom || 'SYSTEM';
      } else {
        payload.created_by = agent?.email || agent?.Nom || 'SYSTEM';
      }
    }
    if ('creeted_by' in (rows[0] || {}) || entity.fields.some((f) => f.key === 'creeted_by')) {
      payload.creeted_by = agent?.email || agent?.Nom || 'SYSTEM';
    }
    if (entity.table === 'headers') {
      payload.option = payload.option ? String(payload.option) : null;
    }
    let response;
    if (entity.table === 'notes' && !editingRow) {
      const cleanedEntries = noteEntries
        .map((entry) => ({
          designation_fr: String(entry.designation_fr || '').trim(),
          designation_eng: String(entry.designation_eng || '').trim(),
        }))
        .filter((entry) => entry.designation_fr || entry.designation_eng);
      if (cleanedEntries.length === 0) {
        setSaving(false);
        return Swal.fire('Champ requis', 'Ajoutez au moins une note (FR ou ENG).', 'warning');
      }
      const rowsToInsert = cleanedEntries.map((entry) => ({
        ...payload,
        Note_fr: entry.designation_fr || null,
        Note_eng: entry.designation_eng || null,
      }));
      response = await supabase.from(entity.table).insert(rowsToInsert);
    } else if (entity.table === 'headers' && !editingRow) {
      const cleanedEntries = headerEntries
        .map((entry) => ({
          designation_fr: String(entry.designation_fr || '').trim(),
          designation_en: String(entry.designation_en || '').trim(),
          type_du_champs: String(entry.type_du_champs || '').trim(),
          option: String(entry.option || '').trim(),
          ordre: String(entry.ordre || '').trim(),
        }))
        .filter((entry) => entry.designation_fr || entry.designation_en);
      if (cleanedEntries.length === 0) {
        setSaving(false);
        return Swal.fire('Champ requis', 'Ajoutez au moins une designation FR/EN.', 'warning');
      }
      if (cleanedEntries.some((entry) => !entry.designation_fr)) {
        setSaving(false);
        return Swal.fire('Champ requis', 'Chaque ligne doit avoir une designation FR.', 'warning');
      }
      if (cleanedEntries.some((entry) => !entry.type_du_champs)) {
        setSaving(false);
        return Swal.fire('Champ requis', 'Chaque ligne doit avoir un Type du champs.', 'warning');
      }
      if (cleanedEntries.some((entry) => entry.type_du_champs === 'Liste' && !entry.option)) {
        setSaving(false);
        return Swal.fire('Champ requis', 'Pour le type Liste, selectionnez une option.', 'warning');
      }
      const rowsToInsert = cleanedEntries.map((entry) => ({
        ...payload,
        designation_fr: entry.designation_fr,
        designation_en: entry.designation_en || null,
        'Type du champs': entry.type_du_champs,
        option: entry.option || null,
        ordre: entry.ordre ? Number(entry.ordre) : null,
      }));
      response = await supabase.from(entity.table).insert(rowsToInsert);
    } else if (entity.table === 'libelle' && !editingRow && selectedLibelleModes.length > 0) {
      const rowsToInsert = selectedLibelleModes.map((mode) => ({
        ...payload,
        mode_transport: mode,
      }));
      response = await supabase.from(entity.table).insert(rowsToInsert);
    } else if (entity.table === 'shipping_documents' && !editingRow && selectedShippingDocModes.length > 0) {
      const des = String(formData.designation || '').trim();
      if (!des) {
        setSaving(false);
        return Swal.fire('Champ requis', 'La désignation est obligatoire.', 'warning');
      }
      const createdByVal = String(formData.created_by ?? '').trim() || agent?.email || agent?.Nom || 'SYSTEM';
      const rowsToInsert = selectedShippingDocModes.map((mode_transport) => ({
        designation: des,
        mode_transport,
        created_by: createdByVal,
      }));
      response = await supabase.from(entity.table).insert(rowsToInsert);
    } else {
      const updateKey = entity.table === 'notes' ? 'Id' : 'id';
      const updateValue = entity.table === 'notes'
        ? (editingRow?.Id ?? editingRow?.id)
        : editingRow?.id;
      response = editingRow
        ? await supabase.from(entity.table).update(payload).eq(updateKey, updateValue)
        : await supabase.from(entity.table).insert([payload]);
    }

    // Compat libelle: certains schemas stockent terminaux_ids en texte/json
    // et d'autres n'ont que terminaux_id (single terminal).
    const terminauxIdsError =
      entity.table === 'libelle' &&
      response.error &&
      /terminaux_ids/i.test(response.error.message || '');
    if (terminauxIdsError) {
      const idsPayload: GenericRow = { ...payload };
      const ids = Array.isArray(idsPayload.terminaux_ids) ? idsPayload.terminaux_ids : [];
      idsPayload.terminaux_ids = JSON.stringify(ids);
      response = editingRow
        ? await supabase.from(entity.table).update(idsPayload).eq('id', editingRow.id)
        : await supabase.from(entity.table).insert([idsPayload]);
    }
    // Dernier fallback legacy: colonne single terminaux_id uniquement.
    const stillTerminauxIdsError =
      entity.table === 'libelle' &&
      response.error &&
      /terminaux_ids/i.test(response.error.message || '');
    if (stillTerminauxIdsError) {
      const fallbackPayload: GenericRow = { ...payload };
      const ids = Array.isArray(fallbackPayload.terminaux_ids) ? fallbackPayload.terminaux_ids : [];
      delete fallbackPayload.terminaux_ids;
      fallbackPayload.terminaux_id = ids.length > 0 ? Number(ids[0]) : null;
      response = editingRow
        ? await supabase.from(entity.table).update(fallbackPayload).eq('id', editingRow.id)
        : await supabase.from(entity.table).insert([fallbackPayload]);
    }

    if (response.error) {
      setSaving(false);
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    setSaving(false);
    closeModal();
    setRefreshTick((prev) => prev + 1);
  };

  const saveCategory = async () => {
    if (!categoryInput.trim()) return;
    setActionLoading((prev) => ({ ...prev, saveCategory: true }));
    const response = editingCategory
      ? await supabase.from('clients_categorie').update({ nom: categoryInput.trim() }).eq('id', editingCategory.id)
      : await supabase.from('clients_categorie').insert([{ nom: categoryInput.trim() }]);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, saveCategory: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    setCategoryInput('');
    setEditingCategory(null);
    await loadClientCategories();
    setRefreshTick((prev) => prev + 1);
    setActionLoading((prev) => ({ ...prev, saveCategory: false }));
  };

  const deleteCategory = async (row: GenericRow) => {
    setActionLoading((prev) => ({ ...prev, [`deleteCategory-${row.id}`]: true }));
    const response = await supabase.from('clients_categorie').delete().eq('id', row.id);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, [`deleteCategory-${row.id}`]: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    await loadClientCategories();
    setActionLoading((prev) => ({ ...prev, [`deleteCategory-${row.id}`]: false }));
  };

  const openPocModal = async (client: GenericRow) => {
    setSelectedClient(client);
    setShowPocModal(true);
    setEditingPoc(null);
    setPocForm({ nom_complet: '', email: '', contact: '', fonction: '' });
    const { data, error } = await supabase.from('client_poc').select('*').eq('id_client', client.id).order('id', { ascending: false });
    if (error) return Swal.fire('Erreur', error.message, 'error');
    setPocRows(data || []);
  };

  const toggleClientExpanded = (clientId: number) => {
    setExpandedClients((prev) => ({ ...prev, [clientId]: !prev[clientId] }));
  };

  const savePoc = async () => {
    if (!selectedClient) return;
    if (!String(pocForm.nom_complet ?? '').trim()) return;
    setActionLoading((prev) => ({ ...prev, savePoc: true }));
    const payload = {
      nom_complet: pocForm.nom_complet || null,
      email: pocForm.email || null,
      contact: pocForm.contact || null,
      fonction: pocForm.fonction || null,
      id_client: selectedClient.id,
    };
    const response = editingPoc
      ? await supabase.from('client_poc').update(payload).eq('id', editingPoc.id)
      : await supabase.from('client_poc').insert([payload]);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, savePoc: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    await loadPocsByClient(rows);
    setRefreshTick((prev) => prev + 1);
    await openPocModal(selectedClient);
    setActionLoading((prev) => ({ ...prev, savePoc: false }));
  };

  const deletePoc = async (row: GenericRow) => {
    if (!selectedClient) return;
    setActionLoading((prev) => ({ ...prev, [`deletePoc-${row.id}`]: true }));
    const response = await supabase.from('client_poc').delete().eq('id', row.id);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, [`deletePoc-${row.id}`]: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    await openPocModal(selectedClient);
    setActionLoading((prev) => ({ ...prev, [`deletePoc-${row.id}`]: false }));
  };

  const savePocDetails = async () => {
    if (!selectedPocDetails) return;
    if (!String(pocDetailsForm.nom_complet ?? '').trim()) {
      Swal.fire('Champ requis', 'Nom complet est obligatoire.', 'warning');
      return;
    }
    const payload = {
      nom_complet: pocDetailsForm.nom_complet || null,
      email: pocDetailsForm.email || null,
      contact: pocDetailsForm.contact || null,
      fonction: pocDetailsForm.fonction || null,
      id_client: pocDetailsForm.id_client ? Number(pocDetailsForm.id_client) : null,
    };
    setActionLoading((prev) => ({ ...prev, savePocDetails: true }));
    const { error } = await supabase.from('client_poc').update(payload).eq('id', selectedPocDetails.id);
    if (error) {
      setActionLoading((prev) => ({ ...prev, savePocDetails: false }));
      return Swal.fire('Erreur', error.message, 'error');
    }

    setSelectedPocDetails((prev) => (prev ? { ...prev, ...payload } : prev));
    setIsPocDetailsEditMode(false);
    await loadPocsByClient(rows);
    setRefreshTick((prev) => prev + 1);

    if (selectedClient) {
      const { data, error: refreshError } = await supabase
        .from('client_poc')
        .select('*')
        .eq('id_client', selectedClient.id)
        .order('id', { ascending: false });
      if (!refreshError) setPocRows(data || []);
    }
    setActionLoading((prev) => ({ ...prev, savePocDetails: false }));
  };

  const saveLibelleCategory = async () => {
    if (!libelleCategoryInput.trim()) return;
    setActionLoading((prev) => ({ ...prev, saveLibelleCategory: true }));
    const nextType = String(libelleCategoryTypeInput || '').trim() || 'Débours';
    const nextCategorieEng = String(libelleCategoryEngInput || '').trim();
    const response = editingLibelleCategory
      ? await supabase
          .from('categorie_libelle')
          .update({ categorie: libelleCategoryInput.trim(), categorie_eng: nextCategorieEng || null, type: nextType })
          .eq('id', editingLibelleCategory.id)
      : await supabase.from('categorie_libelle').insert([{
          categorie: libelleCategoryInput.trim(),
          categorie_eng: nextCategorieEng || null,
          type: nextType,
          created_by: agent?.email || agent?.Nom || 'SYSTEM',
        }]);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, saveLibelleCategory: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    setLibelleCategoryInput('');
    setLibelleCategoryEngInput('');
    setLibelleCategoryTypeInput('Débours');
    setEditingLibelleCategory(null);
    await loadLibelleDependencies();
    setActionLoading((prev) => ({ ...prev, saveLibelleCategory: false }));
  };

  const deleteLibelleCategory = async (row: GenericRow) => {
    setActionLoading((prev) => ({ ...prev, [`deleteLibelleCategory-${row.id}`]: true }));
    const response = await supabase.from('categorie_libelle').delete().eq('id', row.id);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, [`deleteLibelleCategory-${row.id}`]: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    await loadLibelleDependencies();
    setActionLoading((prev) => ({ ...prev, [`deleteLibelleCategory-${row.id}`]: false }));
  };

  const saveUom = async () => {
    if (!uomInput.trim() || !uomSymbolInput.trim()) return;
    if (editingUom && !editingUom.id) {
      return Swal.fire('Erreur', "Impossible de modifier cet UOM (ID manquant). Rechargez la page.", 'error');
    }
    setActionLoading((prev) => ({ ...prev, saveUom: true }));
    const payload = {
      uom: uomInput.trim(),
      symbole: uomSymbolInput.trim(),
      created_by: agent?.email || agent?.Nom || 'SYSTEM',
    };
    const response = editingUom
      ? await supabase.from('uom').update({ uom: payload.uom, symbole: payload.symbole }).eq('id', editingUom.id)
      : await supabase.from('uom').insert([payload]);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, saveUom: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    setUomInput('');
    setUomSymbolInput('');
    setEditingUom(null);
    await loadLibelleDependencies();
    setActionLoading((prev) => ({ ...prev, saveUom: false }));
  };

  const loadTypeNotesRows = async () => {
    const { data } = await supabase.from('note_type').select('*').order('id', { ascending: false });
    setTypeNotesRows(data || []);
  };

  const saveTypeNote = async () => {
    if (!editingTypeNote) {
      const cleanedEntries = typeNoteEntries
        .map((entry) => ({
          designation_fr: String(entry.designation_fr || '').trim(),
          designation_eng: String(entry.designation_eng || '').trim(),
        }))
        .filter((entry) => entry.designation_fr || entry.designation_eng);
      if (cleanedEntries.length === 0) {
        return Swal.fire('Champ requis', 'Ajoutez au moins une designation FR/ENG.', 'warning');
      }
      if (cleanedEntries.some((entry) => !entry.designation_fr)) {
        return Swal.fire('Champ requis', 'Chaque ligne doit avoir une designation FR.', 'warning');
      }
      setActionLoading((prev) => ({ ...prev, saveTypeNote: true }));
      const payloadRows = cleanedEntries.map((entry) => ({
        Type_fr: entry.designation_fr,
        Type_eng: entry.designation_eng || null,
      }));
      const response = await supabase.from('note_type').insert(payloadRows);
      if (response.error) {
        setActionLoading((prev) => ({ ...prev, saveTypeNote: false }));
        return Swal.fire('Erreur', response.error.message, 'error');
      }
      setTypeNoteEntries([{ designation_fr: '', designation_eng: '' }]);
      await loadTypeNotesRows();
      await loadNoteTypeOptions();
      setActionLoading((prev) => ({ ...prev, saveTypeNote: false }));
      return;
    }
    if (!typeNoteFrInput.trim()) return;
    setActionLoading((prev) => ({ ...prev, saveTypeNote: true }));
    const payload = {
      Type_fr: typeNoteFrInput.trim(),
      Type_eng: typeNoteEngInput.trim() || null,
    };
    const response = editingTypeNote
      ? await supabase
          .from('note_type')
          .update({ Type_fr: payload.Type_fr, Type_eng: payload.Type_eng, updated: new Date().toISOString() })
          .eq('id', editingTypeNote.id)
      : await supabase.from('note_type').insert([payload]);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, saveTypeNote: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    setTypeNoteFrInput('');
    setTypeNoteEngInput('');
    setEditingTypeNote(null);
    setTypeNoteEntries([{ designation_fr: '', designation_eng: '' }]);
    await loadTypeNotesRows();
    await loadNoteTypeOptions();
    setActionLoading((prev) => ({ ...prev, saveTypeNote: false }));
  };

  const deleteTypeNote = async (row: GenericRow) => {
    setActionLoading((prev) => ({ ...prev, [`deleteTypeNote-${row.id}`]: true }));
    const response = await supabase.from('note_type').delete().eq('id', row.id);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, [`deleteTypeNote-${row.id}`]: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    await loadTypeNotesRows();
    await loadNoteTypeOptions();
    setActionLoading((prev) => ({ ...prev, [`deleteTypeNote-${row.id}`]: false }));
  };

  const deleteUom = async (row: GenericRow) => {
    setActionLoading((prev) => ({ ...prev, [`deleteUom-${row.id}`]: true }));
    const response = await supabase.from('uom').delete().eq('id', row.id);
    if (response.error) {
      setActionLoading((prev) => ({ ...prev, [`deleteUom-${row.id}`]: false }));
      return Swal.fire('Erreur', response.error.message, 'error');
    }
    await loadLibelleDependencies();
    setActionLoading((prev) => ({ ...prev, [`deleteUom-${row.id}`]: false }));
  };

  const quickAddSelectOption = async (type: 'region' | 'point_entree' | 'terminal') => {
    const hasAccess =
      type === 'region' ? canAddRegion
      : type === 'point_entree' ? canAddPointEntree
      : canAddTerminal;
    if (!hasAccess) {
      return Swal.fire('Acces refuse', "Vous n'avez pas la permission d'ajouter cet element.", 'warning');
    }
    const labels = {
      region: 'region',
      point_entree: "point d'entree",
      terminal: 'terminal',
    } as const;
    const { value } = await Swal.fire({
      title: `Ajouter ${labels[type]}`,
      input: 'text',
      inputPlaceholder: `Saisir ${labels[type]}...`,
      showCancelButton: true,
      confirmButtonText: 'Ajouter',
      cancelButtonText: 'Annuler',
    });
    if (!value || !String(value).trim()) return;
    const payloadValue = String(value).trim();
    const response =
      type === 'region'
        ? await supabase.from('regions').insert([{ designation: payloadValue, created_by: agent?.email || agent?.Nom || 'SYSTEM' }])
        : type === 'point_entree'
          ? await supabase.from('points_entree').insert([{ designation: payloadValue, created_by: agent?.email || agent?.Nom || 'SYSTEM' }])
          : await supabase.from('terminaux').insert([{ designation: payloadValue, created_by: agent?.email || agent?.Nom || 'SYSTEM' }]);
    if (response.error) return Swal.fire('Erreur', response.error.message, 'error');

    if (type === 'region') {
      await loadRegionOptions();
    } else if (type === 'point_entree') {
      await loadPointsEntreeOptions();
      await loadTerminalDependencies();
    } else {
      await loadLibelleDependencies();
    }
  };

  const quickAddCodeAdditionnel = async () => {
    if (!canAddCodeAdditionnel) {
      return Swal.fire('Acces refuse', "Vous n'avez pas la permission d'ajouter un code additionnel.", 'warning');
    }
    const { value } = await Swal.fire({
      title: 'Ajouter code additionnel',
      input: 'text',
      inputPlaceholder: 'Saisir la designation...',
      showCancelButton: true,
      confirmButtonText: 'Ajouter',
      cancelButtonText: 'Annuler',
    });
    const designation = String(value || '').trim();
    if (!designation) return;
    const { error } = await supabase.from('Code_additionnel').insert([
      { designation, creeted_by: agent?.email || agent?.Nom || 'SYSTEM' },
    ]);
    if (error) return Swal.fire('Erreur', error.message, 'error');
    await loadNoteTypeOptions();
    setFormData((prev) => ({ ...prev, 'Code additionnel': designation }));
    Swal.fire('Succes', 'Code additionnel ajoute.', 'success');
  };

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDirection('asc');
  };

  const sortLabel = (key: string) => {
    if (sortKey !== key) return '↕';
    return sortDirection === 'asc' ? '↑' : '↓';
  };

  const toggleClientStatus = async (row: GenericRow) => {
    const key = `toggleClient-${row.id}`;
    setActionLoading((prev) => ({ ...prev, [key]: true }));
    const nextStatus = !row.statut;
    const { error } = await supabase.from('clients').update({ statut: nextStatus }).eq('id', row.id);
    if (error) {
      setActionLoading((prev) => ({ ...prev, [key]: false }));
      Swal.fire('Erreur', error.message, 'error');
      return;
    }
    setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, statut: nextStatus } : item)));
    setActionLoading((prev) => ({ ...prev, [key]: false }));
  };

  const toggleLibelleTva = async (row: GenericRow) => {
    const key = `toggleLibelleTva-${row.id}`;
    setActionLoading((prev) => ({ ...prev, [key]: true }));
    const nextTva = !row.tva;
    const { error } = await supabase.from('libelle').update({ tva: nextTva }).eq('id', row.id);
    if (error) {
      setActionLoading((prev) => ({ ...prev, [key]: false }));
      Swal.fire('Erreur', error.message, 'error');
      return;
    }
    setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, tva: nextTva } : item)));
    setActionLoading((prev) => ({ ...prev, [key]: false }));
  };

  function getLibelleTerminalIds(row: GenericRow): number[] {
    const fromText = row.terminaux_id_text;
    if (typeof fromText === 'string' && fromText.trim()) {
      try {
        const parsed = JSON.parse(fromText);
        if (Array.isArray(parsed)) return parsed.map((v: any) => Number(v)).filter((v: number) => Number.isFinite(v));
      } catch {
        const split = fromText
          .split(',')
          .map((part: string) => Number(String(part).trim()))
          .filter((v: number) => Number.isFinite(v));
        if (split.length > 0) return split;
      }
    }
    const direct = row.terminaux_ids;
    if (Array.isArray(direct)) return direct.map((v: any) => Number(v)).filter((v: number) => Number.isFinite(v));
    if (typeof direct === 'string' && direct.trim()) {
      try {
        const parsed = JSON.parse(direct);
        if (Array.isArray(parsed)) return parsed.map((v: any) => Number(v)).filter((v: number) => Number.isFinite(v));
      } catch {
        // ignore malformed legacy payload
      }
    }
    if (row.terminaux_id != null && row.terminaux_id !== '') return [Number(row.terminaux_id)];
    return [];
  }

  function getLibelleTerminalNames(row: GenericRow): string[] {
    const ids = getLibelleTerminalIds(row);
    return ids
      .map((id) => terminauxOptions.find((terminal) => terminal.id === id)?.designation)
      .filter((name): name is string => Boolean(name));
  }

  const exportLibellesByCategory = (category: string, categoryRows: GenericRow[]) => {
    const payload = categoryRows.map((row, index) => ({
      'N°': index + 1,
      'Charge': row.charge || '',
      'UOM': row.uom || '',
      'Montant achat': row.montant_achat ?? 0,
      'Montant vente': row.montant_vente ?? 0,
      'Mode transport': row.mode_transport || '',
      'Mouvement': row.mouvement || '',
      'TVA': row.tva ? 'Actif' : 'Inactif',
      'Terminal': getLibelleTerminalNames(row).join(', '),
      'Categorie': row.Categorie || '',
    }));
    const worksheet = XLSX.utils.json_to_sheet(payload);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Libelles');
    const safeCategory = category.replace(/[\\/:*?"<>|]/g, '_');
    XLSX.writeFile(workbook, `libelles_${safeCategory}.xlsx`);
  };

  const visibleColumns = entity?.fields.map((f) => f.key) || [];
  const categoryButtonClass =
    'inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2 text-sm text-white hover:from-indigo-700 hover:to-violet-700';
  const refreshButtonClass =
    'inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 px-3 py-2 text-sm text-white hover:from-blue-700 hover:to-cyan-700';
  const newButtonClass =
    'inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-3 py-2 text-sm text-white hover:from-purple-700 hover:to-indigo-700';

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-gray-200 p-3 border-b">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-gray-900">{menuTitle}</h1>
          {entity && (
            <div className="ml-auto flex items-center gap-2">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher..."
                  className="w-64 rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              {entity.table === 'clients' && canCreateRow && (
                <button
                  onClick={() => setShowCategoryModal(true)}
                  className={categoryButtonClass}
                >
                  <Users size={16} />
                  Categorie client
                </button>
              )}
              {entity.table === 'libelle' && (
                <button
                  onClick={() => setShowUomModal(true)}
                  className={categoryButtonClass}
                >
                  <Ruler size={16} />
                  UOM
                </button>
              )}
              {entity.table === 'libelle' && (
                <button
                  onClick={() => {
                    setEditingLibelleCategory(null);
                    setLibelleCategoryInput('');
                    setLibelleCategoryEngInput('');
                    setLibelleCategoryTypeInput('Débours');
                    setShowLibelleCategoryModal(true);
                  }}
                  className={categoryButtonClass}
                >
                  <Users size={16} />
                  Categorie libelle
                </button>
              )}
              {entity.table === 'notes' && (
                <button
                  onClick={() => {
                    setEditingTypeNote(null);
                    setTypeNoteFrInput('');
                    setTypeNoteEngInput('');
                    setTypeNoteEntries([{ designation_fr: '', designation_eng: '' }]);
                    setShowTypeNotesModal(true);
                    void loadTypeNotesRows();
                  }}
                  className={categoryButtonClass}
                >
                  <Users size={16} />
                  Type de notes
                </button>
              )}
              <button onClick={() => setRefreshTick((prev) => prev + 1)} className={refreshButtonClass} disabled={loading}>
                {loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                Actualiser
              </button>
              <button onClick={openCreate} className={newButtonClass} disabled={!canCreateInCurrentPage}>
                <Plus size={16} />
                Nouveau
              </button>
            </div>
          )}
        </div>
      </div>

      {!entity ? (
        <div className="p-6">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6">
            <p className="text-sm text-slate-700">{defaultText}</p>
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-4">
          {entity.table === 'libelle' ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-800">{entity.title}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={libelleModeFilter}
                  onChange={(e) => setLibelleModeFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Tous modes</option>
                  <option value="Aérien">Aérien</option>
                  <option value="Maritime">Maritime</option>
                  <option value="Routier">Routier</option>
                </select>
                <select
                  value={libelleMovementFilter}
                  onChange={(e) => setLibelleMovementFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Tous mouvements</option>
                  <option value="Import">Import</option>
                  <option value="Export">Export</option>
                </select>
                <select
                  value={libelleTerminalFilter}
                  onChange={(e) => setLibelleTerminalFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Tous terminaux</option>
                  {terminauxOptions.map((terminal) => (
                    <option key={terminal.id} value={terminal.id}>{terminal.designation}</option>
                  ))}
                </select>
              </div>
            </div>
          ) : entity.table !== 'clients' ? (
            <h2 className="text-lg font-semibold text-slate-800">{entity.title}</h2>
          ) : null}
          <div className="overflow-auto rounded-lg border border-slate-200">
            {entity.table === 'libelle' ? (
              <table className="w-full text-sm">
                <tbody>
                  {loading ? (
                    <tr><td colSpan={(canEditRow || canDeleteRow) ? 10 : 9} className="px-3 py-8 text-center text-slate-500">Chargement...</td></tr>
                  ) : filteredRows.length === 0 ? (
                    <tr><td colSpan={(canEditRow || canDeleteRow) ? 10 : 9} className="px-3 py-2"><AnimatedEmptyState compact actionLabel="Réinitialiser" onAction={resetFilters} /></td></tr>
                  ) : (
                    Object.entries(
                      sortedRows.reduce((acc: Record<string, GenericRow[]>, row) => {
                        const category = String(row.Categorie || 'Sans categorie');
                        if (!acc[category]) acc[category] = [];
                        acc[category].push(row);
                        return acc;
                      }, {})
                    ).map(([category, categoryRows]) => {
                      const isExpanded = expandedLibelleCategories[category] === true;
                      return (
                        <Fragment key={`grp-${category}`}>
                          <tr key={`cat-${category}`} className="border-t bg-slate-50">
                            <td colSpan={(canEditRow || canDeleteRow) ? 10 : 9} className="px-3 py-2">
                              <div className="flex items-center justify-between gap-3">
                                <button
                                  type="button"
                                  onClick={() => setExpandedLibelleCategories((prev) => ({ ...prev, [category]: !isExpanded }))}
                                  className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700"
                                >
                                  <span>{isExpanded ? '▾' : '▸'}</span>
                                  <span>{category}</span>
                                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs">{categoryRows.length}</span>
                                </button>
                                {canExportLibelle && (
                                  <button
                                    type="button"
                                    onClick={() => exportLibellesByCategory(category, categoryRows)}
                                    className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                                  >
                                    <Download size={13} />
                                    Export Excel
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                          {isExpanded && (
                          <tr className="bg-slate-100 border-t">
                              <th className="px-3 py-2 text-left">N°</th>
                              <th className="px-3 py-2 text-left">Charge</th>
                              <th className="px-3 py-2 text-left">UOM</th>
                              <th className="px-3 py-2 text-left">Montant achat</th>
                              <th className="px-3 py-2 text-left">Montant vente</th>
                              <th className="px-3 py-2 text-left">Mode transport</th>
                              <th className="px-3 py-2 text-left">Mouvement</th>
                              <th className="px-3 py-2 text-left">TVA</th>
                              <th className="px-3 py-2 text-left">Terminal</th>
                            </tr>
                          )}
                          {isExpanded && categoryRows.map((row, index) => (
                            <tr
                              key={row.id}
                              className="border-t hover:bg-slate-50"
                              onContextMenu={(e) => {
                                e.preventDefault();
                                setContextMenu({ row, x: e.clientX, y: e.clientY });
                              }}
                            >
                              <td className="px-3 py-2">{index + 1}</td>
                              <td className="px-3 py-2">{row.charge || '-'}</td>
                              <td className="px-3 py-2">{row.uom || '-'}</td>
                              <td className="px-3 py-2">{row.montant_achat ?? 0}</td>
                              <td className="px-3 py-2">{row.montant_vente ?? 0}</td>
                              <td className="px-3 py-2">
                                <span className="inline-flex rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">{row.mode_transport || '-'}</span>
                              </td>
                              <td className="px-3 py-2">
                                <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">{row.mouvement || '-'}</span>
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void toggleLibelleTva(row)}
                                    disabled={actionLoading[`toggleLibelleTva-${row.id}`]}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${row.tva ? 'bg-emerald-600' : 'bg-slate-400'} disabled:opacity-60`}
                                  >
                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${row.tva ? 'translate-x-6' : 'translate-x-1'}`} />
                                  </button>
                                  {actionLoading[`toggleLibelleTva-${row.id}`] && <Loader2 size={12} className="animate-spin text-slate-500" />}
                                </div>
                              </td>
                              <td className="px-3 py-2">
                                {getLibelleTerminalNames(row).length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {getLibelleTerminalNames(row).map((name) => (
                                      <span key={`${row.id}-${name}`} className="inline-flex rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">{name}</span>
                                    ))}
                                  </div>
                                ) : '-'}
                              </td>
                            </tr>
                          ))}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : entity.table !== 'clients' ? (
              <table className={`w-full ${isCotationNoteTable || isHeadersTable ? 'text-xs' : 'text-sm'}`}>
                <thead className="bg-slate-100">
                  <tr>
                    <th className={`text-left cursor-pointer select-none ${isHeadersTable ? 'px-2 py-1.5' : 'px-3 py-2'}`} onClick={() => toggleSort('id')}>N° {sortLabel('id')}</th>
                    {genericVisibleFields.map((field) => (
                      <th
                        key={field.key}
                        onClick={() => toggleSort(field.key)}
                        className={`text-left whitespace-nowrap cursor-pointer select-none ${isHeadersTable ? 'px-2 py-1.5' : 'px-3 py-2'}`}
                      >
                        {field.label} {sortLabel(field.key)}
                      </th>
                    ))}
                    {hasInlineActionsInGenericTable && <th className="px-3 py-2 text-left">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={genericVisibleFields.length + (hasInlineActionsInGenericTable ? 2 : 1)} className="px-3 py-8 text-center text-slate-500">Chargement...</td></tr>
                  ) : filteredRows.length === 0 ? (
                    <tr><td colSpan={genericVisibleFields.length + (hasInlineActionsInGenericTable ? 2 : 1)} className="px-3 py-2"><AnimatedEmptyState compact actionLabel="Réinitialiser" onAction={resetFilters} /></td></tr>
                  ) : (
                    sortedRows.map((row, index) => (
                      <tr
                        key={row.id}
                        className="border-t hover:bg-slate-50"
                        onContextMenu={(e) => {
                          if (entity.table !== 'terminaux' && entity.table !== 'notes' && entity.table !== 'headers') return;
                          e.preventDefault();
                          setContextMenu({ row, x: e.clientX, y: e.clientY });
                        }}
                      >
                        <td className={isHeadersTable ? 'px-2 py-1.5' : 'px-3 py-2'}>{index + 1}</td>
                        {genericVisibleFields.map((field) => (
                          <td key={`${row.id}-${field.key}`} className={isHeadersTable ? 'px-2 py-1.5' : 'px-3 py-2'}>
                            {field.type === 'boolean' ? (row[field.key] ? 'Actif' : 'Inactif') : String(row[field.key] ?? '-')}
                          </td>
                        ))}
                        {hasInlineActionsInGenericTable && (
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              {canEditRow && (
                                <button onClick={() => openEdit(row)} className="inline-flex items-center gap-1 rounded border border-amber-300 px-2 py-1 text-amber-700 hover:bg-amber-50">
                                  <Edit2 size={14} /> Modifier
                                </button>
                              )}
                              {canDeleteRow && (
                                <button onClick={() => handleDelete(row)} className="inline-flex items-center gap-1 rounded border border-red-300 px-2 py-1 text-red-700 hover:bg-red-50">
                                  <Trash2 size={14} /> Supprimer
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="px-3 py-2 text-left cursor-pointer select-none" onClick={() => toggleSort('id')}>N° {sortLabel('id')}</th>
                    <th className="px-3 py-2 text-left cursor-pointer select-none" onClick={() => toggleSort('nom')}>Nom {sortLabel('nom')}</th>
                    <th className="px-3 py-2 text-left cursor-pointer select-none" onClick={() => toggleSort('pays_sige')}>Pays siege {sortLabel('pays_sige')}</th>
                    <th className="px-3 py-2 text-left cursor-pointer select-none" onClick={() => toggleSort('categorie')}>Categorie {sortLabel('categorie')}</th>
                    <th className="px-3 py-2 text-left cursor-pointer select-none" onClick={() => toggleSort('statut')}>Actif {sortLabel('statut')}</th>
                    <th className="px-3 py-2 text-left cursor-pointer select-none" onClick={() => toggleSort('adresse_facturation')}>Adresse {sortLabel('adresse_facturation')}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">Chargement...</td></tr>
                  ) : filteredRows.length === 0 ? (
                    <tr><td colSpan={6} className="px-3 py-2"><AnimatedEmptyState compact actionLabel="Réinitialiser" onAction={resetFilters} /></td></tr>
                  ) : (
                    sortedRows.map((row, index) => (
                      <>
                        <tr
                          key={row.id}
                          className="cursor-pointer border-t hover:bg-slate-50 transition-transform duration-200 hover:scale-[1.01]"
                          onClick={() => toggleClientExpanded(row.id)}
                          onContextMenu={(e) => {
                            if (!canEditRow && !canDeleteRow) return;
                            e.preventDefault();
                            setContextMenu({ row, x: e.clientX, y: e.clientY });
                          }}
                        >
                          <td className="px-3 py-2 font-semibold text-slate-600">{index + 1}</td>
                          <td className="px-3 py-2">{row.nom || '-'}</td>
                          <td className="px-3 py-2">
                            {row.pays_sige ? (
                              <span className="inline-flex items-center gap-2">
                                {getCountryCode(row.pays_sige) ? (
                                  <img
                                    src={`https://flagcdn.com/16x12/${getCountryCode(row.pays_sige)}.png`}
                                    alt={row.pays_sige}
                                    className="h-3 w-4 rounded-[2px] object-cover"
                                  />
                                ) : (
                                  <span>🏳️</span>
                                )}
                                <span>{row.pays_sige}</span>
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="px-3 py-2">{row.categorie || '-'}</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void toggleClientStatus(row);
                                }}
                                disabled={actionLoading[`toggleClient-${row.id}`]}
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${row.statut ? 'bg-emerald-600' : 'bg-slate-400'} disabled:opacity-60`}
                              >
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${row.statut ? 'translate-x-6' : 'translate-x-1'}`} />
                              </button>
                              {actionLoading[`toggleClient-${row.id}`] && <Loader2 size={12} className="animate-spin text-slate-500" />}
                            </div>
                          </td>
                          <td className="px-3 py-2">{row.adresse_facturation || '-'}</td>
                        </tr>
                        {expandedClients[row.id] && (
                          <tr className="bg-slate-50/70 border-t">
                            <td colSpan={6} className="px-4 py-3">
                              <div className="h-px bg-slate-300 mb-3" />
                              <div className="min-h-32 rounded border border-slate-200 bg-slate-100 px-3 py-4">
                                <div className="flex items-start gap-4 overflow-x-auto">
                                  {(pocsByClient[row.id] || []).map((poc) => (
                                    <button
                                      key={poc.id}
                                      onClick={() => setSelectedPocDetails(poc)}
                                      className="flex flex-shrink-0 flex-col items-center gap-1 transition-transform duration-200 hover:scale-110"
                                    >
                                      <img
                                        src={unknownProfile}
                                        alt={poc.nom_complet || 'POC'}
                                        className="h-14 w-14 rounded-full border-2 border-white shadow"
                                        onError={(e) => {
                                          const target = e.target as HTMLImageElement;
                                          target.src = 'https://ui-avatars.com/api/?name=Unknown&background=e2e8f0&color=334155';
                                        }}
                                      />
                                      <span className="max-w-24 truncate rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                        {poc.nom_complet || 'Unknown'}
                                      </span>
                                    </button>
                                  ))}
                                  <button
                                    onClick={() => void openPocModal(row)}
                                    className="flex flex-shrink-0 flex-col items-center gap-1"
                                    title="Ajouter un POC"
                                  >
                                    <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-indigo-400 bg-white text-indigo-600 shadow hover:bg-indigo-50">
                                      <Plus size={20} />
                                    </span>
                                    <span className="max-w-24 truncate rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                      Ajouter
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed z-[120] w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
          style={{ left: Math.min(contextMenu.x, window.innerWidth - 190), top: Math.min(contextMenu.y, window.innerHeight - 200) }}
        >
          {canEditRow && (
            <button
              onClick={() => {
                openEdit(contextMenu.row);
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-2 text-sm text-slate-700 hover:bg-slate-100"
            >
              <Edit2 size={14} />
              Modifier
            </button>
          )}
          {canEditRow && entity?.table === 'clients' && (
            <button
              onClick={() => {
                void openPocModal(contextMenu.row);
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-2 text-sm text-slate-700 hover:bg-slate-100"
            >
              <Users size={14} />
              Gérer POC
            </button>
          )}
          {canDeleteRow && (
            <button
              onClick={() => {
                void handleDelete(contextMenu.row);
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-2 text-sm text-rose-700 hover:bg-rose-50"
            >
              <Trash2 size={14} />
              Supprimer
            </button>
          )}
          {!canEditRow && !canDeleteRow && (
            <div className="rounded px-2 py-2 text-xs text-slate-500">
              Aucun droit de modification/suppression sur cette ligne.
            </div>
          )}
        </div>
      )}

      {isModalOpen && entity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className={`w-full rounded-xl bg-white shadow-xl ${entity.table === 'headers' ? 'max-w-6xl' : 'max-w-3xl'}`}>
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingRow
                  ? `Modifier - ${entity.title}`
                  : entity.table === 'shipping_documents'
                    ? 'Ajouter un nouveau document'
                    : `Nouveau - ${entity.title}`}
              </h3>
              <button onClick={closeModal} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className={`grid grid-cols-1 gap-4 p-5 ${entity.table === 'libelle' ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
              {entity.fields
                .filter((f) => !f.readOnly)
                .filter((f) => !(entity.table === 'notes' && !editingRow && (f.key === 'Note_fr' || f.key === 'Note_eng')))
                .filter((f) => !(entity.table === 'headers' && !editingRow && (f.key === 'designation_fr' || f.key === 'designation_en' || f.key === 'Type du champs' || f.key === 'option' || f.key === 'ordre')))
                .map((field) => (
                <div key={field.key} className="contents">
                <div
                  className={
                    entity.table === 'clients' && field.key === 'adresse_facturation'
                      ? 'md:col-span-2'
                      : entity.table === 'shipping_documents' && field.key === 'mode_transport' && !editingRow
                        ? 'md:col-span-2'
                        : ''
                  }
                >
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-sm font-medium text-slate-700">{field.label}{field.required ? ' *' : ''}</label>
                    {entity.table === 'clients' && field.key === 'categorie' && (
                      <button
                        type="button"
                        onClick={() => setShowCategoryModal(true)}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        Ajouter
                      </button>
                    )}
                    {entity.table === 'libelle' && field.key === 'uom' && canAddUom && (
                      <button type="button" onClick={() => setShowUomModal(true)} className="text-xs font-semibold text-blue-600 hover:text-blue-700">Ajouter</button>
                    )}
                    {entity.table === 'libelle' && field.key === 'Categorie' && canAddLibelleCategory && (
                      <button type="button" onClick={() => setShowLibelleCategoryModal(true)} className="text-xs font-semibold text-blue-600 hover:text-blue-700">Ajouter</button>
                    )}
                    {entity.table === 'libelle' && field.key === 'terminaux_ids' && canAddTerminal && (
                      <button type="button" onClick={() => void quickAddSelectOption('terminal')} className="text-xs font-semibold text-blue-600 hover:text-blue-700">Ajouter</button>
                    )}
                    {entity.table === 'points_entree' && field.key === 'region' && canAddRegion && (
                      <button type="button" onClick={() => void quickAddSelectOption('region')} className="text-xs font-semibold text-blue-600 hover:text-blue-700">Ajouter</button>
                    )}
                    {entity.table === 'terminaux' && field.key === 'point_entree' && canAddPointEntree && (
                      <button type="button" onClick={() => void quickAddSelectOption('point_entree')} className="text-xs font-semibold text-blue-600 hover:text-blue-700">Ajouter</button>
                    )}
                    {entity.table === 'terminaux' && field.key === 'region' && canAddRegion && (
                      <button type="button" onClick={() => void quickAddSelectOption('region')} className="text-xs font-semibold text-blue-600 hover:text-blue-700">Ajouter</button>
                    )}
                    {entity.table === 'bureau_douane' && field.key === 'region' && canAddRegion && (
                      <button type="button" onClick={() => void quickAddSelectOption('region')} className="text-xs font-semibold text-blue-600 hover:text-blue-700">Ajouter</button>
                    )}
                    {entity.table === 'notes' && field.key === 'Code additionnel' && canAddCodeAdditionnel && (
                      <button type="button" onClick={() => void quickAddCodeAdditionnel()} className="text-xs font-semibold text-blue-600 hover:text-blue-700">Ajouter</button>
                    )}
                  </div>
                  {field.type === 'boolean' ? (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${formData[field.key] ? 'bg-emerald-600' : 'bg-slate-400'}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${formData[field.key] ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                      <span className="text-sm text-slate-700">{formData[field.key] ? 'Actif' : 'Inactif'}</span>
                    </div>
                  ) : entity.table === 'shipping_documents' && field.key === 'mode_transport' && !editingRow ? (
                    <fieldset className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3">
                      <p className="text-xs text-slate-500">
                        Un enregistrement par mode coché sera créé dans la table shipping_documents.
                      </p>
                      <div className="flex flex-col gap-2">
                        {SHIPPING_DOC_MODE_OPTIONS.map(({ value, label }) => {
                          const checked = selectedShippingDocModes.includes(value);
                          return (
                            <label key={value} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setSelectedShippingDocModes((prev) =>
                                    e.target.checked ? [...prev, value] : prev.filter((m) => m !== value)
                                  );
                                }}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                              />
                              <span>{label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ) : entity.table === 'shipping_documents' && field.key === 'created_by' ? (
                    <>
                      <input
                        list="shipping-doc-agents-datalist"
                        autoComplete="off"
                        value={formData[field.key] ?? ''}
                        onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder="Rechercher un agent ou saisir un nom"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <datalist id="shipping-doc-agents-datalist">
                        {Array.from(
                          new Set(
                            shippingDocAgentOptions.flatMap((a) =>
                              [String(a.Nom || '').trim(), String(a.email || '').trim()].filter(Boolean)
                            )
                          )
                        ).map((v) => (
                          <option key={v} value={v} />
                        ))}
                      </datalist>
                    </>
                  ) : field.type === 'select' && entity.table !== 'libelle' && !(entity.table === 'shipping_documents' && !editingRow) && (field.key === 'mode_transport' || field.key === 'Mode transport' || field.key === 'mode de transport') ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner mode transport</option>
                      <option value="Aérien">Aérien</option>
                      <option value="Maritime">Maritime</option>
                      <option value="Routier">Routier</option>
                    </select>
                  ) : field.type === 'select' && field.key === 'mouvement' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner mouvement</option>
                      <option value="Import">Import</option>
                      <option value="Export">Export</option>
                      <option value="Domestique">Domestique</option>
                    </select>
                  ) : field.type === 'select' && entity.table === 'headers' && field.key === 'service' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner service</option>
                      {serviceOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'headers' && field.key === 'Type du champs' ? (
                    <select
                      value={formData[field.key] ?? 'Zone de saisie'}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                          option: e.target.value === 'Liste' ? prev.option || '' : '',
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      {HEADER_FIELD_TYPES.map((fieldType) => (
                        <option key={fieldType} value={fieldType}>{fieldType}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'headers' && field.key === 'option' && String(formData['Type du champs'] || '') === 'Liste' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner une liste</option>
                      {headerOptionChoices.map((listItem) => (
                        <option key={listItem.key} value={listItem.key}>{listItem.label}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'headers' && field.key === 'option' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Aucune option</option>
                      {HEADER_SPECIAL_OPTION_CHOICES.map((optionValue) => (
                        <option key={optionValue} value={optionValue}>{optionValue}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'notes' && (field.key === 'Code additionnel' || field.key === 'Type') ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner type</option>
                      {(field.key === 'Code additionnel' ? codeAdditionnelOptions : noteTypeOptions).map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'clients' && field.key === 'categorie' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner une categorie</option>
                      {clientCategories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'libelle' && field.key === 'uom' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner UOM</option>
                      {uomOptions.map((uom) => (
                        <option key={uom} value={uom}>{uom}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'libelle' && field.key === 'mode_transport' ? (
                    editingRow ? (
                      <select
                        value={formData[field.key] ?? ''}
                        onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Selectionner mode transport</option>
                        <option value="Aérien">Aérien</option>
                        <option value="Maritime">Maritime</option>
                        <option value="Routier">Routier</option>
                      </select>
                    ) : (
                      <div className="max-h-28 space-y-2 overflow-auto rounded-lg border border-slate-300 px-3 py-2">
                        {['Aérien', 'Maritime', 'Routier'].map((mode) => {
                          const checked = selectedLibelleModes.includes(mode);
                          return (
                            <label key={mode} className="flex items-center gap-2 text-sm text-slate-700">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const nextValues = e.target.checked
                                    ? [...selectedLibelleModes, mode]
                                    : selectedLibelleModes.filter((value) => value !== mode);
                                  setSelectedLibelleModes(nextValues);
                                  setFormData((prev) => ({ ...prev, [field.key]: nextValues[0] || '' }));
                                }}
                              />
                              <span>{mode}</span>
                            </label>
                          );
                        })}
                      </div>
                    )
                  ) : field.type === 'select' && entity.table === 'libelle' && field.key === 'mouvement' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner mouvement</option>
                      <option value="Import">Import</option>
                      <option value="Export">Export</option>
                    </select>
                  ) : field.type === 'select' && entity.table === 'libelle' && field.key === 'Categorie' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner categorie</option>
                      {libelleCategories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'libelle' && field.key === 'linkedheader' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner header lié</option>
                      {headerLinkOptions
                        .filter((header) => {
                          const selectedModes = effectiveLibelleModes.map((mode) => mode.toLowerCase());
                          if (selectedModes.length === 0) return true;
                          return selectedModes.includes(String(header.mode_transport || '').trim().toLowerCase());
                        })
                        .map((header) => (
                          <option key={`${header.designation}-${header.mode_transport || 'all'}`} value={header.designation}>
                            {header.designation}
                          </option>
                        ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'libelle' && field.key === 'terminaux_ids' ? (
                    <div className="max-h-28 space-y-2 overflow-auto rounded-lg border border-slate-300 px-3 py-2">
                      {terminauxOptions.filter((terminal) => {
                        const selectedModes = effectiveLibelleModes.map((mode) => mode.toLowerCase());
                        if (selectedModes.length === 0) return true;
                        return selectedModes.includes(String(terminal.mode_transport || '').trim().toLowerCase());
                      }).map((terminal) => {
                        const selectedIds: number[] = Array.isArray(formData[field.key]) ? formData[field.key] : [];
                        const checked = selectedIds.includes(terminal.id);
                        return (
                          <label key={terminal.id} className="flex items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const nextValues = e.target.checked
                                  ? [...selectedIds, terminal.id]
                                  : selectedIds.filter((id) => id !== terminal.id);
                                setFormData((prev) => ({ ...prev, [field.key]: nextValues }));
                              }}
                            />
                            <span>{terminal.designation}</span>
                          </label>
                        );
                      })}
                      {terminauxOptions.filter((terminal) => {
                        const selectedModes = effectiveLibelleModes.map((mode) => mode.toLowerCase());
                        if (selectedModes.length === 0) return true;
                        return selectedModes.includes(String(terminal.mode_transport || '').trim().toLowerCase());
                      }).length === 0 && (
                        <div className="text-xs text-slate-500">
                          Aucun terminal pour ce mode de transport.
                        </div>
                      )}
                    </div>
                  ) : field.type === 'select' && entity.table === 'terminaux' && field.key === 'mode_transport' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner mode transport</option>
                      <option value="Aérien">Aérien</option>
                      <option value="Maritime">Maritime</option>
                      <option value="Routier">Routier</option>
                    </select>
                  ) : field.type === 'select' && entity.table === 'terminaux' && field.key === 'point_entree' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner point d'entree</option>
                      {terminalPointEntreeOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  ) : field.type === 'select' && entity.table === 'terminaux' && field.key === 'region' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner region</option>
                      {terminalRegionOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  ) : (entity.table === 'points_entree' || entity.table === 'bureau_douane') && field.key === 'region' ? (
                    <select
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner region</option>
                      {regionOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  ) : entity.table === 'clients' && field.key === 'pays_sige' ? (
                    <>
                      <input
                        list="countries-list"
                        value={formData[field.key] ?? ''}
                        onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder="Rechercher un pays..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <datalist id="countries-list">
                        {countries.map((country) => (
                          <option key={country.code} value={country.name} />
                        ))}
                      </datalist>
                    </>
                  ) : entity.table === 'clients' && field.key === 'adresse_facturation' ? (
                    <textarea
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  ) : entity.table === 'libelle' && field.key === 'montant_vente' ? (
                    <input
                      type="number"
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  ) : entity.table === 'libelle' && field.key === 'tva' ? (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${formData[field.key] ? 'bg-emerald-600' : 'bg-slate-400'}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${formData[field.key] ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                      <span className="text-sm text-slate-700">{formData[field.key] ? 'Oui' : 'Non'}</span>
                    </div>
                  ) : (
                    <input
                      type={field.type === 'number' ? 'number' : 'text'}
                      value={formData[field.key] ?? ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={
                        entity.table === 'shipping_documents' && field.key === 'designation'
                          ? 'Entrez la désignation du document'
                          : undefined
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  )}
                </div>
                {entity.table === 'libelle' && field.key === 'montant_vente' && (
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Marge</label>
                    <input
                      type="number"
                      value={(() => {
                        const achat = Number(formData.montant_achat || 0);
                        const vente = Number(formData.montant_vente || 0);
                        return Number.isNaN(vente - achat) ? 0 : vente - achat;
                      })()}
                      readOnly
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                    />
                  </div>
                )}
                </div>
              ))}
            </div>
            {entity.table === 'notes' && (
              <div className="px-5 pb-5">
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">Notes (FR / ENG)</label>
                  <button
                    type="button"
                    onClick={() => setNoteEntries((prev) => [...prev, { designation_fr: '', designation_eng: '' }])}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Ajouter une ligne
                  </button>
                </div>
                <div className="space-y-2">
                  {noteEntries.map((entry, index) => (
                    <div key={`note-entry-${index}`} className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto]">
                      <input
                        type="text"
                        value={entry.designation_fr}
                        onChange={(e) =>
                          setNoteEntries((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, designation_fr: e.target.value } : item))
                          )
                        }
                        placeholder="Note FR"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={entry.designation_eng}
                        onChange={(e) =>
                          setNoteEntries((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, designation_eng: e.target.value } : item))
                          )
                        }
                        placeholder="Note ENG"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setNoteEntries((prev) =>
                            prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)
                          )
                        }
                        className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {entity.table === 'headers' && !editingRow && (
              <div className="px-5 pb-5">
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">Headers</label>
                  <button
                    type="button"
                    onClick={() =>
                      setHeaderEntries((prev) => [
                        ...prev,
                        { designation_fr: '', designation_en: '', type_du_champs: 'Zone de saisie', option: '', ordre: String(prev.length + 1) },
                      ])
                    }
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Ajouter une ligne
                  </button>
                </div>
                <div className="space-y-2">
                  {headerEntries.map((entry, index) => (
                    <div key={`header-entry-${index}`} className="grid min-w-0 grid-cols-1 gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_170px_190px_90px_92px]">
                      <input
                        type="text"
                        value={entry.designation_fr}
                        onChange={(e) =>
                          setHeaderEntries((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, designation_fr: e.target.value } : item))
                          )
                        }
                        placeholder="Designation FR (obligatoire)"
                        className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={entry.designation_en}
                        onChange={(e) =>
                          setHeaderEntries((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, designation_en: e.target.value } : item))
                          )
                        }
                        placeholder="Designation EN"
                        className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <select
                        value={entry.type_du_champs}
                        onChange={(e) =>
                          setHeaderEntries((prev) =>
                            prev.map((item, i) =>
                              i === index
                                ? {
                                    ...item,
                                    type_du_champs: e.target.value,
                                    option: e.target.value === 'Liste' ? item.option : '',
                                  }
                                : item
                            )
                          )
                        }
                        className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        {HEADER_FIELD_TYPES.map((fieldType) => (
                          <option key={fieldType} value={fieldType}>{fieldType}</option>
                        ))}
                      </select>
                      {entry.type_du_champs === 'Liste' ? (
                        <select
                          value={entry.option}
                          onChange={(e) =>
                            setHeaderEntries((prev) =>
                              prev.map((item, i) => (i === index ? { ...item, option: e.target.value } : item))
                            )
                          }
                          className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        >
                          <option value="">Selectionner une liste</option>
                          {headerOptionChoices.map((listItem) => (
                            <option key={listItem.key} value={listItem.key}>{listItem.label}</option>
                          ))}
                        </select>
                      ) : (
                        <select
                          value={entry.option}
                          onChange={(e) =>
                            setHeaderEntries((prev) =>
                              prev.map((item, i) => (i === index ? { ...item, option: e.target.value } : item))
                            )
                          }
                          className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        >
                          <option value="">Aucune option</option>
                          {HEADER_SPECIAL_OPTION_CHOICES.map((optionValue) => (
                            <option key={optionValue} value={optionValue}>{optionValue}</option>
                          ))}
                        </select>
                      )}
                      <input
                        type="number"
                        min={1}
                        value={entry.ordre}
                        onChange={(e) =>
                          setHeaderEntries((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, ordre: e.target.value } : item))
                          )
                        }
                        placeholder="Ordre"
                        className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setHeaderEntries((prev) =>
                            prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)
                          )
                        }
                        className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 border-t px-5 py-3">
              <button onClick={closeModal} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Annuler</button>
              <button onClick={saveRow} disabled={saving} className="rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-4 py-2 text-sm text-white hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 disabled:opacity-60">
                {saving ? 'Enregistrement...' : entity.table === 'shipping_documents' && !editingRow ? 'Ajouter' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">Categorie clients</h3>
              <button onClick={() => setShowCategoryModal(false)} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="space-y-3 p-4">
              <label className="block text-xs font-semibold text-slate-600">Nom categorie *</label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input value={categorySearch} onChange={(e) => setCategorySearch(e.target.value)} placeholder="Rechercher categorie..." className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input value={categoryInput} onChange={(e) => setCategoryInput(e.target.value)} placeholder="Nom categorie (obligatoire)..." className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button onClick={saveCategory} disabled={actionLoading.saveCategory} className="rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-3 py-2 text-sm text-white hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 disabled:opacity-60 inline-flex items-center gap-2">
                  {actionLoading.saveCategory && <Loader2 size={14} className="animate-spin" />}
                  {editingCategory ? 'Mettre a jour' : 'Ajouter'}
                </button>
              </div>
              <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100"><tr><th className="px-3 py-2 text-left">ID</th><th className="px-3 py-2 text-left">Nom</th><th className="px-3 py-2 text-left">Actions</th></tr></thead>
                  <tbody>
                    {filteredCategories.map((row) => (
                      <tr key={row.id} className="border-t">
                        <td className="px-3 py-2">{row.id}</td>
                        <td className="px-3 py-2">{row.nom}</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-2">
                            <button onClick={() => { setEditingCategory(row); setCategoryInput(row.nom || ''); }} className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700">Modifier</button>
                            <button onClick={() => void deleteCategory(row)} disabled={actionLoading[`deleteCategory-${row.id}`]} className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 inline-flex items-center gap-1 disabled:opacity-60">
                              {actionLoading[`deleteCategory-${row.id}`] && <Loader2 size={12} className="animate-spin" />}
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {showLibelleCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">Categorie libelle</h3>
              <button onClick={() => setShowLibelleCategoryModal(false)} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="space-y-3 p-4">
              <label className="block text-xs font-semibold text-slate-600">Nom categorie *</label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={libelleCategorySearch}
                    onChange={(e) => setLibelleCategorySearch(e.target.value)}
                    placeholder="Rechercher categorie..."
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={libelleCategoryInput}
                  onChange={(e) => setLibelleCategoryInput(e.target.value)}
                  placeholder="Nom categorie (obligatoire)..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={libelleCategoryEngInput}
                  onChange={(e) => setLibelleCategoryEngInput(e.target.value)}
                  placeholder="Nom categorie ENG..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={libelleCategoryTypeInput}
                  onChange={(e) => setLibelleCategoryTypeInput(e.target.value)}
                  className="w-44 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Débours">Débours</option>
                  <option value="Prestation">Prestation</option>
                </select>
                <button onClick={saveLibelleCategory} disabled={actionLoading.saveLibelleCategory} className="rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-3 py-2 text-sm text-white hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 disabled:opacity-60 inline-flex items-center gap-2">
                  {actionLoading.saveLibelleCategory && <Loader2 size={14} className="animate-spin" />}
                  {editingLibelleCategory ? 'Mettre a jour' : 'Ajouter'}
                </button>
              </div>
              <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100"><tr><th className="px-3 py-2 text-left">ID</th><th className="px-3 py-2 text-left">Categorie</th><th className="px-3 py-2 text-left">Categorie ENG</th><th className="px-3 py-2 text-left">Type</th><th className="px-3 py-2 text-left">Actions</th></tr></thead>
                  <tbody>
                    {filteredLibelleCategories.map((row) => (
                      <tr key={row.id} className="border-t">
                        <td className="px-3 py-2">{row.id}</td>
                        <td className="px-3 py-2">{row.categorie}</td>
                        <td className="px-3 py-2">{row.categorie_eng || '-'}</td>
                        <td className="px-3 py-2">{row.type || 'Débours'}</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-2">
                            <button onClick={() => { setEditingLibelleCategory(row); setLibelleCategoryInput(row.categorie || ''); setLibelleCategoryEngInput(row.categorie_eng || ''); setLibelleCategoryTypeInput(String(row.type || 'Débours')); }} className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700">Modifier</button>
                            <button onClick={() => void deleteLibelleCategory(row)} disabled={actionLoading[`deleteLibelleCategory-${row.id}`]} className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 inline-flex items-center gap-1 disabled:opacity-60">
                              {actionLoading[`deleteLibelleCategory-${row.id}`] && <Loader2 size={12} className="animate-spin" />}
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {showUomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">UOM</h3>
              <button onClick={() => setShowUomModal(false)} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="space-y-3 p-4">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={uomSearch}
                  onChange={(e) => setUomSearch(e.target.value)}
                  placeholder="Rechercher UOM..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                <input
                  value={uomInput}
                  onChange={(e) => setUomInput(e.target.value)}
                  placeholder="UOM (obligatoire)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={uomSymbolInput}
                  onChange={(e) => setUomSymbolInput(e.target.value)}
                  placeholder="Symbole (obligatoire)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button onClick={saveUom} disabled={actionLoading.saveUom} className="rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-3 py-2 text-sm text-white hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 disabled:opacity-60 inline-flex items-center justify-center gap-2">
                  {actionLoading.saveUom && <Loader2 size={14} className="animate-spin" />}
                  {editingUom ? 'Mettre a jour' : 'Ajouter'}
                </button>
              </div>
              <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100"><tr><th className="px-3 py-2 text-left">ID</th><th className="px-3 py-2 text-left">UOM</th><th className="px-3 py-2 text-left">Symbole</th><th className="px-3 py-2 text-left">Actions</th></tr></thead>
                  <tbody>
                    {filteredUomRows.map((row) => (
                      <tr key={row.id} className="border-t">
                        <td className="px-3 py-2">{row.id}</td>
                        <td className="px-3 py-2">{row.uom}</td>
                        <td className="px-3 py-2">{row.symbole}</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-2">
                            <button onClick={() => { setEditingUom(row); setUomInput(row.uom || ''); setUomSymbolInput(row.symbole || ''); }} className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700">Modifier</button>
                            <button onClick={() => void deleteUom(row)} disabled={actionLoading[`deleteUom-${row.id}`]} className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 inline-flex items-center gap-1 disabled:opacity-60">
                              {actionLoading[`deleteUom-${row.id}`] && <Loader2 size={12} className="animate-spin" />}
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {showTypeNotesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">Type de notes</h3>
              <button
                onClick={() => {
                  setShowTypeNotesModal(false);
                  setEditingTypeNote(null);
                  setTypeNoteFrInput('');
                  setTypeNoteEngInput('');
                  setTypeNoteEntries([{ designation_fr: '', designation_eng: '' }]);
                }}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 p-4">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={typeNotesSearch}
                  onChange={(e) => setTypeNotesSearch(e.target.value)}
                  placeholder="Rechercher type de note..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
                />
              </div>
              {editingTypeNote ? (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto]">
                  <input
                    value={typeNoteFrInput}
                    onChange={(e) => setTypeNoteFrInput(e.target.value)}
                    placeholder="Designation FR (obligatoire)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    value={typeNoteEngInput}
                    onChange={(e) => setTypeNoteEngInput(e.target.value)}
                    placeholder="Designation ENG"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <div className="flex items-center gap-2">
                    <button onClick={saveTypeNote} disabled={actionLoading.saveTypeNote} className="w-full rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-3 py-2 text-sm text-white hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 disabled:opacity-60 inline-flex items-center justify-center gap-2">
                      {actionLoading.saveTypeNote && <Loader2 size={14} className="animate-spin" />}
                      Mettre a jour
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTypeNote(null);
                        setTypeNoteFrInput('');
                        setTypeNoteEngInput('');
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-slate-700">Insertion multiple (Designation FR / ENG)</label>
                    <button
                      type="button"
                      onClick={() => setTypeNoteEntries((prev) => [...prev, { designation_fr: '', designation_eng: '' }])}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                      Ajouter une ligne
                    </button>
                  </div>
                  {typeNoteEntries.map((entry, index) => (
                    <div key={`type-note-entry-${index}`} className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto]">
                      <input
                        value={entry.designation_fr}
                        onChange={(e) =>
                          setTypeNoteEntries((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, designation_fr: e.target.value } : item))
                          )
                        }
                        placeholder="Designation FR (obligatoire)"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        value={entry.designation_eng}
                        onChange={(e) =>
                          setTypeNoteEntries((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, designation_eng: e.target.value } : item))
                          )
                        }
                        placeholder="Designation ENG"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setTypeNoteEntries((prev) =>
                            prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)
                          )
                        }
                        className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                  <div className="flex justify-end">
                    <button onClick={saveTypeNote} disabled={actionLoading.saveTypeNote} className="rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-3 py-2 text-sm text-white hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 disabled:opacity-60 inline-flex items-center justify-center gap-2">
                      {actionLoading.saveTypeNote && <Loader2 size={14} className="animate-spin" />}
                      Ajouter
                    </button>
                  </div>
                </div>
              )}
              <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100"><tr><th className="px-3 py-2 text-left">ID</th><th className="px-3 py-2 text-left">Designation FR</th><th className="px-3 py-2 text-left">Designation ENG</th><th className="px-3 py-2 text-left">Actions</th></tr></thead>
                  <tbody>
                    {filteredTypeNotesRows.map((row) => (
                      <tr key={row.id} className="border-t">
                        <td className="px-3 py-2">{row.id}</td>
                        <td className="px-3 py-2">{row.Type_fr}</td>
                        <td className="px-3 py-2">{row.Type_eng || '-'}</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setEditingTypeNote(row);
                                setTypeNoteFrInput(row.Type_fr || '');
                                setTypeNoteEngInput(row.Type_eng || '');
                              }}
                              className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700"
                            >
                              Modifier
                            </button>
                            <button
                              onClick={() => void deleteTypeNote(row)}
                              disabled={actionLoading[`deleteTypeNote-${row.id}`]}
                              className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 inline-flex items-center gap-1 disabled:opacity-60"
                            >
                              {actionLoading[`deleteTypeNote-${row.id}`] && <Loader2 size={12} className="animate-spin" />}
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPocModal && selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="w-full max-w-4xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 className="text-lg font-semibold text-slate-900">POC - {selectedClient.nom}</h3>
              <button onClick={() => setShowPocModal(false)} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="space-y-3 p-4">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={pocSearch} onChange={(e) => setPocSearch(e.target.value)} placeholder="Rechercher POC..." className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                <input value={pocForm.nom_complet ?? ''} onChange={(e) => setPocForm((p) => ({ ...p, nom_complet: e.target.value }))} placeholder="Nom complet" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input value={pocForm.email ?? ''} onChange={(e) => setPocForm((p) => ({ ...p, email: e.target.value }))} placeholder="Email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input value={pocForm.contact ?? ''} onChange={(e) => setPocForm((p) => ({ ...p, contact: e.target.value }))} placeholder="Contact" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input value={pocForm.fonction ?? ''} onChange={(e) => setPocForm((p) => ({ ...p, fonction: e.target.value }))} placeholder="Fonction" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end">
                <button onClick={savePoc} disabled={actionLoading.savePoc} className="rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-3 py-2 text-sm text-white hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 inline-flex items-center gap-2 disabled:opacity-60">
                  {actionLoading.savePoc && <Loader2 size={14} className="animate-spin" />}
                  {editingPoc ? 'Mettre a jour POC' : 'Ajouter POC'}
                </button>
              </div>
              <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="px-3 py-2 text-left">Nom</th>
                      <th className="px-3 py-2 text-left">Email</th>
                      <th className="px-3 py-2 text-left">Contact</th>
                      <th className="px-3 py-2 text-left">Fonction</th>
                      <th className="px-3 py-2 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPocRows.map((row) => (
                      <tr key={row.id} className="border-t">
                        <td className="px-3 py-2">{row.nom_complet}</td>
                        <td className="px-3 py-2">{row.email || '-'}</td>
                        <td className="px-3 py-2">{row.contact || '-'}</td>
                        <td className="px-3 py-2">{row.fonction || '-'}</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-2">
                            <button onClick={() => { setEditingPoc(row); setPocForm({ nom_complet: row.nom_complet || '', email: row.email || '', contact: row.contact || '', fonction: row.fonction || '' }); }} className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700">
                              Modifier
                            </button>
                            <button onClick={() => void deletePoc(row)} disabled={actionLoading[`deletePoc-${row.id}`]} className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 inline-flex items-center gap-1 disabled:opacity-60">
                              {actionLoading[`deletePoc-${row.id}`] && <Loader2 size={12} className="animate-spin" />}
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedPocDetails && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-xs rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="relative">
              <img src={unknownProfile} alt="Profil POC" className="h-48 w-full object-cover" />
              <div className="absolute right-2 top-2 flex items-center gap-1">
                {!isPocDetailsEditMode && (
                  <button
                    onClick={() => setIsPocDetailsEditMode(true)}
                    className="rounded-md bg-white/90 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white"
                  >
                    Modifier
                  </button>
                )}
                <button onClick={() => setSelectedPocDetails(null)} className="rounded-md bg-white/90 p-1 text-slate-700 hover:bg-white">
                  <X size={14} />
                </button>
              </div>
            </div>
            <div className="space-y-3 p-4 text-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">My profile</h3>
                <p className="text-[10px] text-slate-400">Last login: N/A</p>
              </div>
              {!isPocDetailsEditMode ? (
                <>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="border-b border-slate-100 pb-1">
                      <p className="text-slate-400">Nom</p>
                      <p className="font-medium text-slate-700">{selectedPocDetails.nom_complet || '-'}</p>
                    </div>
                    <div className="border-b border-slate-100 pb-1">
                      <p className="text-slate-400">Contact</p>
                      <p className="font-medium text-slate-700">{selectedPocDetails.contact || '-'}</p>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="border-b border-slate-100 pb-1">
                      <p className="text-slate-400">Email</p>
                      <p className="font-medium text-slate-700 truncate">{selectedPocDetails.email || '-'}</p>
                    </div>
                    <div className="border-b border-slate-100 pb-1">
                      <p className="text-slate-400">Fonction</p>
                      <p className="font-medium text-slate-700">{selectedPocDetails.fonction || '-'}</p>
                    </div>
                    <div className="border-b border-slate-100 pb-1">
                      <p className="text-slate-400">Client</p>
                      <p className="font-medium text-slate-700">
                        {rows.find((client) => client.id === Number(selectedPocDetails.id_client))?.nom || '-'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <p className="text-[11px] text-orange-500">SMS clients activation</p>
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Nom complet</label>
                    <input
                      value={pocDetailsForm.nom_complet ?? ''}
                      onChange={(e) => setPocDetailsForm((prev) => ({ ...prev, nom_complet: e.target.value }))}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
                    <input
                      value={pocDetailsForm.email ?? ''}
                      onChange={(e) => setPocDetailsForm((prev) => ({ ...prev, email: e.target.value }))}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Contact</label>
                    <input
                      value={pocDetailsForm.contact ?? ''}
                      onChange={(e) => setPocDetailsForm((prev) => ({ ...prev, contact: e.target.value }))}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Fonction</label>
                    <input
                      value={pocDetailsForm.fonction ?? ''}
                      onChange={(e) => setPocDetailsForm((prev) => ({ ...prev, fonction: e.target.value }))}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Changer de client</label>
                    <select
                      value={pocDetailsForm.id_client ?? ''}
                      onChange={(e) => setPocDetailsForm((prev) => ({ ...prev, id_client: e.target.value }))}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Selectionner un client</option>
                      {rows.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.nom || `Client #${client.id}`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setIsPocDetailsEditMode(false)}
                      className="rounded border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50"
                    >
                      Annuler
                    </button>
                    <button onClick={() => void savePocDetails()} disabled={actionLoading.savePocDetails} className="rounded bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-3 py-1.5 text-xs text-white inline-flex items-center gap-2 disabled:opacity-60">
                      {actionLoading.savePocDetails && <Loader2 size={12} className="animate-spin" />}
                      Modifier
                    </button>
                  </div>
                </>
              )}
              {!isPocDetailsEditMode && (
                <div className="pt-2 flex justify-center">
                  <button onClick={() => setIsPocDetailsEditMode(true)} className="rounded-full bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-8 py-1.5 text-xs font-semibold text-white">
                    Modifier
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

