import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Eye, FileImage, FileSpreadsheet, FileText, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import Swal from 'sweetalert2';
import { supabase } from '../services/supabase';
import { usePermission } from '../hooks/usePermission';
import AccessDenied from '../components/AccessDenied';
import AnimatedEmptyState from '../components/AnimatedEmptyState';
import type { AO } from '../types';
import { dedupeEmails, sendCotationNotification } from '../services/cotationNotificationService';

type AORecord = AO;
type AOUploadedFile = { name: string; path: string; url: string; size?: number; type?: string; uploaded_at?: string };
type ReferenceMailRow = { titre: string; email: string };
type AgentDirectoryItem = { name: string; email: string };
type ContextMenuState = { row: AORecord; x: number; y: number } | null;
type SaveProgressState = { percent: number; step: string };
type FilePreviewModalState = { row: AORecord; activeFile?: AOUploadedFile | null } | null;

const BUCKET = 'ao_files';
const EMPTY_FORM: AORecord = {
  Numero: '',
  Client: '',
  type: '',
  titre: '',
  "Date reception": null,
  "Date limite": null,
  "Date envoi": null,
  "Reference mail": '',
  "BID manager": '',
  "fichier attaché": [],
  "fichier soumis": [],
  commentaire: '',
};

interface Props { activeMenu?: string; menuTitle?: string; focusAoNumber?: string | null; }

const toDateInput = (value: string | null | undefined) => (value ? String(value).slice(0, 10) : '');
const toDateDisplay = (value: string | null | undefined) => {
  const raw = toDateInput(value);
  if (!raw) return '-';
  const [y, m, d] = raw.split('-');
  if (!y || !m || !d) return raw;
  return `${d}/${m}/${y}`;
};
const normalizeFileList = (value: unknown): AOUploadedFile[] => (Array.isArray(value) ? (value as AOUploadedFile[]) : []);
const sanitizeName = (value: string) => value.replace(/[^\w.-]+/g, '_');
const getPublicFileUrl = (path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
const getFileExtension = (fileName: string) => {
  const name = String(fileName || '').toLowerCase();
  const clean = name.split('?')[0].split('#')[0];
  const parts = clean.split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
};
const getPreviewUrl = (file: AOUploadedFile | null | undefined) => {
  if (!file?.url) return '';
  const ext = getFileExtension(file.name || file.path || '');
  const officeExtensions = new Set(['xlsx', 'xls', 'csv', 'doc', 'docx', 'ppt', 'pptx']);
  if (officeExtensions.has(ext)) {
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(file.url)}`;
  }
  return file.url;
};
const parseReferenceMail = (value: unknown): ReferenceMailRow[] => {
  if (!value) return [];
  if (Array.isArray(value)) return value as ReferenceMailRow[];
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? (parsed as ReferenceMailRow[]) : [];
  } catch {
    return [];
  }
};

export default function AppelsOffresManagementPage({ activeMenu = 'ao-appels-offres-donnees', menuTitle = "Appels d'offres", focusAoNumber = null }: Props) {
  const { canView, canCreate, canEdit, canDelete, hasPermission } = usePermission();
  const canCreateRow = canCreate('ao-appels-offres') || canCreate('paramettre');
  const canEditRow = canEdit('ao-appels-offres') || canEdit('paramettre');
  const canDeleteRow = canDelete('ao-appels-offres') || canDelete('paramettre');
  const canViewRow = canView('ao-appels-offres') || canView('paramettre');
  const [rows, setRows] = useState<AORecord[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [agentDirectory, setAgentDirectory] = useState<AgentDirectoryItem[]>([]);
  const [clients, setClients] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'statistique' | 'donnees'>('donnees');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null);
  const [editingRow, setEditingRow] = useState<AORecord | null>(null);
  const [form, setForm] = useState<AORecord>(EMPTY_FORM);
  const [referenceMails, setReferenceMails] = useState<ReferenceMailRow[]>([]);
  const [refDraft, setRefDraft] = useState<ReferenceMailRow>({ titre: '', email: '' });
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const [showManagerSuggestions, setShowManagerSuggestions] = useState(false);
  const [attachPending, setAttachPending] = useState<File[]>([]);
  const [submitPending, setSubmitPending] = useState<File[]>([]);
  const [removedAttachPaths, setRemovedAttachPaths] = useState<string[]>([]);
  const [removedSubmitPaths, setRemovedSubmitPaths] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState<SaveProgressState>({ percent: 0, step: '' });
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [filePreviewModal, setFilePreviewModal] = useState<FilePreviewModalState>(null);
  const [isAttachExpanded, setIsAttachExpanded] = useState(true);
  const [isSubmitExpanded, setIsSubmitExpanded] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const iframeContainerRef = useRef<HTMLDivElement | null>(null);
  const [selectedStatsYear, setSelectedStatsYear] = useState<string>('all');
  const [selectedStatsMonth, setSelectedStatsMonth] = useState<string>('all');
  const consumedDeepLinkAoRef = useRef<string | null>(null);

  const fetchRows = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('AO')
        .select(`
          "ID","Numéro","Client","type","titre","Date reception","Date limite","Date envoi",
          "Reference mail","BID manager","fichier attaché","fichier soumis","commentaire"
        `)
        .order('ID', { ascending: false });
      if (error) throw error;
      setRows(((data || []).map((row: any) => ({
        ID: row['ID'],
        Numero: row['Numéro'] || '',
        Client: row['Client'] || '',
        type: row['type'] || '',
        titre: row['titre'] || '',
        "Date reception": row['Date reception'] || null,
        "Date limite": row['Date limite'] || null,
        "Date envoi": row['Date envoi'] || null,
        "Reference mail": row['Reference mail'] || '',
        "BID manager": row['BID manager'] || '',
        "fichier attaché": normalizeFileList(row['fichier attaché']),
        "fichier soumis": normalizeFileList(row['fichier soumis']),
        commentaire: row['commentaire'] || '',
      })) as AORecord[]));
    } catch (error: any) {
      setRows([]);
      Swal.fire('Erreur', error?.message || 'Impossible de charger les appels d\'offres', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
    const loadPredictions = async () => {
      const { data: agentData } = await supabase.from('AGENTS').select('Nom,email');
      const agentNames = (agentData || []).map((a: any) => String(a.Nom || a.email || '')).filter(Boolean);
      setAgents(Array.from(new Set(agentNames)));
      setAgentDirectory(
        (agentData || []).map((a: any) => ({
          name: String(a.Nom || a.email || '').trim(),
          email: String(a.email || '').trim(),
        }))
      );
      const { data: clientData } = await supabase.from('clients').select('nom');
      const clientNames = (clientData || []).map((c: any) => String(c.nom || '')).filter(Boolean);
      setClients(Array.from(new Set(clientNames)));
    };
    loadPredictions();
  }, []);

  useEffect(() => {
    if (activeMenu === 'ao-appels-offres-statistique') {
      setActiveTab('statistique');
      return;
    }
    setActiveTab('donnees');
    if (activeMenu === 'ao-appels-offres-nouveau' && canCreateRow) openCreateModal();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMenu]);

  useEffect(() => {
    if (!contextMenu) return;
    const closeMenu = () => setContextMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [contextMenu]);

  useEffect(() => {
    const target = String(focusAoNumber || '').trim();
    if (!target || loading || rows.length === 0) return;
    if (consumedDeepLinkAoRef.current === target.toLowerCase()) return;
    const row = rows.find((item) => String(item.Numero || '').trim().toLowerCase() === target.toLowerCase());
    if (!row) return;
    consumedDeepLinkAoRef.current = target.toLowerCase();
    setActiveTab('donnees');
    openEditModal(row, 'view');
    const url = new URL(window.location.href);
    url.searchParams.delete('openAo');
    window.history.replaceState({}, '', url.toString());
  }, [focusAoNumber, rows, loading]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const periodFilteredRows = useMemo(() => {
    return rows.filter((row) => {
      const refDate = row["Date reception"] || row["Date envoi"] || row["Date limite"];
      if (!refDate) return false;
      const d = new Date(refDate);
      if (selectedStatsYear !== 'all' && String(d.getFullYear()) !== selectedStatsYear) return false;
      if (selectedStatsMonth !== 'all' && String(d.getMonth() + 1).padStart(2, '0') !== selectedStatsMonth) return false;
      return true;
    });
  }, [rows, selectedStatsYear, selectedStatsMonth]);

  const filteredRows = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return periodFilteredRows;
    return periodFilteredRows.filter((row) =>
      [row.Numero, row.Client, row.titre, row.type, row["BID manager"]]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    );
  }, [periodFilteredRows, search]);

  const statusFor = (row: AORecord) => {
    if (row["Date envoi"]) return 'Soumis';
    return 'En cours';
  };
  const formatDuration = (from: string | null, to: string | null) => {
    if (!from || !to) return { label: '-', color: 'text-slate-500' };
    const fromDate = new Date(from).getTime();
    const toDate = new Date(to).getTime();
    const diffDays = Math.ceil((toDate - fromDate) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { label: `${Math.abs(diffDays)}j depasse`, color: 'text-red-600' };
    if (diffDays <= 3) return { label: `${diffDays}j`, color: 'text-red-600' };
    if (diffDays <= 7) return { label: `${diffDays}j`, color: 'text-amber-600' };
    return { label: `${diffDays}j`, color: 'text-emerald-600' };
  };
  const ttFor = (row: AORecord) => {
    if (row["Date envoi"]) return formatDuration(row["Date reception"], row["Date envoi"]);
    const nowIso = new Date(now).toISOString().slice(0, 10);
    return formatDuration(nowIso, row["Date limite"]);
  };
  const deadlineMeta = (row: AORecord) => {
    const deadline = toDateInput(row["Date limite"]);
    if (!deadline) {
      return { text: '-', badge: 'bg-slate-100 text-slate-600 border-slate-200' };
    }
    const deadlineDisplay = toDateDisplay(deadline);
    if (row["Date envoi"]) {
      return { text: `${deadlineDisplay} (soumis)`, badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    const today = new Date(now).toISOString().slice(0, 10);
    const diffMs = new Date(deadline).getTime() - new Date(today).getTime();
    const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (daysLeft < 0) return { text: `${deadlineDisplay} (dépassée de ${Math.abs(daysLeft)}j)`, badge: 'bg-rose-50 text-rose-700 border-rose-200' };
    if (daysLeft <= 2) return { text: `${deadlineDisplay} (urgence ${daysLeft}j)`, badge: 'bg-red-50 text-red-700 border-red-200' };
    if (daysLeft <= 7) return { text: `${deadlineDisplay} (${daysLeft}j restants)`, badge: 'bg-amber-50 text-amber-700 border-amber-200' };
    return { text: `${deadlineDisplay} (${daysLeft}j restants)`, badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  };
  const monthlyStats = useMemo(() => {
    const buckets = new Array(12).fill(0);
    rows.forEach((row) => {
      const raw = row["Date reception"] || row["Date envoi"] || row["Date limite"];
      if (!raw) return;
      const month = new Date(raw).getMonth();
      if (month >= 0 && month <= 11) buckets[month] += 1;
    });
    return buckets;
  }, [rows]);
  const statsRows = useMemo(() => periodFilteredRows, [periodFilteredRows]);
  const statsYears = useMemo(() => {
    const years = Array.from(
      new Set(
        rows
          .map((row) => row["Date reception"] || row["Date envoi"] || row["Date limite"])
          .filter(Boolean)
          .map((date) => String(new Date(String(date)).getFullYear()))
      )
    ).sort((a, b) => Number(b) - Number(a));
    return years;
  }, [rows]);
  const monthlyStatsFiltered = useMemo(() => {
    if (selectedStatsMonth === 'all') {
      const buckets = new Array(12).fill(0);
      statsRows.forEach((row) => {
        const raw = row["Date reception"] || row["Date envoi"] || row["Date limite"];
        if (!raw) return;
        const month = new Date(raw).getMonth();
        if (month >= 0 && month <= 11) buckets[month] += 1;
      });
      return buckets;
    }

    const targetYear = selectedStatsYear === 'all' ? new Date(now).getFullYear() : Number(selectedStatsYear);
    const targetMonth = Number(selectedStatsMonth);
    const dayBuckets = new Array(30).fill(0);
    statsRows.forEach((row) => {
      const raw = row["Date reception"] || row["Date envoi"] || row["Date limite"];
      if (!raw) return;
      const d = new Date(raw);
      if (d.getFullYear() !== targetYear || d.getMonth() + 1 !== targetMonth) return;
      const dayIndex = d.getDate() - 1;
      if (dayIndex >= 0 && dayIndex < 30) dayBuckets[dayIndex] += 1;
    });
    return dayBuckets;
  }, [statsRows, selectedStatsMonth, selectedStatsYear, now]);
  const top10Clients = useMemo(() => {
    const map = new Map<string, number>();
    statsRows.forEach((row) => {
      const key = (row.Client || 'N/A').trim();
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([client, total]) => ({ client, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [statsRows]);
  const evolutionLabels = useMemo(() => {
    if (selectedStatsMonth === 'all') return ['Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aou', 'Sep', 'Oct', 'Nov', 'Dec'];
    return monthlyStatsFiltered.map((_, idx) => String(idx + 1));
  }, [selectedStatsMonth, monthlyStatsFiltered]);
  const clientPredictions = useMemo(() => Array.from(new Set([...clients, ...rows.map((r) => r.Client).filter(Boolean)])), [clients, rows]);
  const filteredClientSuggestions = useMemo(() => {
    const query = form.Client.toLowerCase().trim();
    if (!query) return clientPredictions.slice(0, 8);
    return clientPredictions.filter((item) => item.toLowerCase().includes(query)).slice(0, 8);
  }, [clientPredictions, form.Client]);
  const filteredManagerSuggestions = useMemo(() => {
    const query = form["BID manager"].toLowerCase().trim();
    if (!query) return agents.slice(0, 8);
    return agents.filter((item) => item.toLowerCase().includes(query)).slice(0, 8);
  }, [agents, form]);

  const resolveBidManagerEmail = (value: string) => {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (raw.includes('@')) return raw.toLowerCase();
    const match = agentDirectory.find((agent) => agent.name.toLowerCase() === raw.toLowerCase());
    return String(match?.email || '').toLowerCase();
  };

  const openCreateModal = () => {
    setEditingRow(null);
    setForm(EMPTY_FORM);
    setReferenceMails([]);
    setRefDraft({ titre: '', email: '' });
    setAttachPending([]);
    setSubmitPending([]);
    setRemovedAttachPaths([]);
    setRemovedSubmitPaths([]);
    setModalMode('create');
  };

  const openEditModal = (row: AORecord, mode: 'edit' | 'view') => {
    setEditingRow(row);
    setForm({ ...EMPTY_FORM, ...row, "Date reception": toDateInput(row["Date reception"]) || null, "Date limite": toDateInput(row["Date limite"]) || null, "Date envoi": toDateInput(row["Date envoi"]) || null, "fichier attaché": normalizeFileList(row["fichier attaché"]), "fichier soumis": normalizeFileList(row["fichier soumis"]) });
    setReferenceMails(parseReferenceMail(row["Reference mail"]));
    setRefDraft({ titre: '', email: '' });
    setAttachPending([]);
    setSubmitPending([]);
    setRemovedAttachPaths([]);
    setRemovedSubmitPaths([]);
    setModalMode(mode);
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingRow(null);
    setForm(EMPTY_FORM);
    setReferenceMails([]);
    setRefDraft({ titre: '', email: '' });
    setAttachPending([]);
    setSubmitPending([]);
    setRemovedAttachPaths([]);
    setRemovedSubmitPaths([]);
  };

  const uploadFiles = async (files: File[], folder: 'attaches' | 'soumis', numero: string) => {
    const uploaded: AOUploadedFile[] = [];
    for (const file of files) {
      const referenceFolder = sanitizeName(numero || 'sans-reference');
      const path = `${referenceFolder}/${folder}/${Date.now()}-${sanitizeName(file.name)}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      uploaded.push({ name: file.name, path, url: data.publicUrl, size: file.size, type: file.type, uploaded_at: new Date().toISOString() });
    }
    return uploaded;
  };

  const moveFileToReferenceFolder = async (
    file: AOUploadedFile,
    oldReference: string,
    newReference: string
  ): Promise<AOUploadedFile> => {
    const oldPrefix = `${sanitizeName(oldReference || 'sans-reference')}/`;
    const newPrefix = `${sanitizeName(newReference || 'sans-reference')}/`;
    if (!file.path.startsWith(oldPrefix)) return file;
    const nextPath = `${newPrefix}${file.path.slice(oldPrefix.length)}`;
    if (nextPath === file.path) return file;
    const { error } = await supabase.storage.from(BUCKET).move(file.path, nextPath);
    if (error) throw error;
    return {
      ...file,
      path: nextPath,
      url: getPublicFileUrl(nextPath),
    };
  };

  const saveRow = async () => {
    if (!form.Numero || !form.Client || !form.type || !form.titre || !form["BID manager"] || !form["Date reception"] || !form["Date limite"]) {
      Swal.fire('Info', "Champs requis: N° Appel d'Offre, Client, Type, Titre, BID Manager, Date de reception, Date limite.", 'info');
      return;
    }
    setSaving(true);
    setSaveProgress({ percent: 5, step: 'Preparation du formulaire...' });
    try {
      const progressBaseSteps = 5;
      const totalFiles = attachPending.length + submitPending.length;
      const totalSteps = progressBaseSteps + Math.max(totalFiles, 0);
      let completedSteps = 0;
      const advanceProgress = (step: string) => {
        completedSteps += 1;
        const percent = Math.min(99, Math.round((completedSteps / totalSteps) * 100));
        setSaveProgress({ percent, step });
      };

      advanceProgress('Analyse des elements du formulaire...');

      const uploadedAttach = await uploadFiles(attachPending, 'attaches', form.Numero);
      if (attachPending.length > 0) {
        attachPending.forEach((file, index) => {
          advanceProgress(`Upload fichier attache (${index + 1}/${attachPending.length}) : ${file.name}`);
        });
      }
      const uploadedSubmit = await uploadFiles(submitPending, 'soumis', form.Numero);
      if (submitPending.length > 0) {
        submitPending.forEach((file, index) => {
          advanceProgress(`Upload fichier soumis (${index + 1}/${submitPending.length}) : ${file.name}`);
        });
      }

      const mergedAttach = [...normalizeFileList(form["fichier attaché"]).filter((f) => !removedAttachPaths.includes(f.path)), ...uploadedAttach];
      const mergedSubmit = [...normalizeFileList(form["fichier soumis"]).filter((f) => !removedSubmitPaths.includes(f.path)), ...uploadedSubmit];
      advanceProgress('Synchronisation des fichiers...');

      const previousReference = String(editingRow?.Numero || '');
      const currentReference = String(form.Numero || '');
      const isReferenceChanged = modalMode === 'edit' && previousReference && currentReference && previousReference !== currentReference;

      let normalizedAttach = mergedAttach;
      let normalizedSubmit = mergedSubmit;
      if (isReferenceChanged) {
        setSaveProgress({ percent: Math.max(saveProgress.percent, 70), step: 'Mise a jour des chemins bucket...' });
        normalizedAttach = await Promise.all(
          mergedAttach.map((file) => moveFileToReferenceFolder(file, previousReference, currentReference))
        );
        normalizedSubmit = await Promise.all(
          mergedSubmit.map((file) => moveFileToReferenceFolder(file, previousReference, currentReference))
        );
      }

      const payload = {
        "Numéro": form.Numero,
        "Client": form.Client,
        "type": form.type,
        "titre": form.titre,
        "Date reception": form["Date reception"] || null,
        "Date limite": form["Date limite"] || null,
        "Date envoi": form["Date envoi"] || null,
        "Reference mail": JSON.stringify(referenceMails),
        "BID manager": form["BID manager"] || null,
        "fichier attaché": normalizedAttach,
        "fichier soumis": normalizedSubmit,
        "commentaire": form.commentaire || null,
      };
      advanceProgress('Enregistrement en base...');
      if (modalMode === 'edit' && editingRow?.ID !== undefined) {
        const { error } = await supabase.from('AO').update(payload).eq('ID', editingRow.ID);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('AO').insert(payload);
        if (error) throw error;
      }
      const pathsToDelete = [...removedAttachPaths, ...removedSubmitPaths];
      if (pathsToDelete.length > 0) await supabase.storage.from(BUCKET).remove(pathsToDelete);
      advanceProgress('Nettoyage des fichiers retires...');

      const bidManagerEmail = resolveBidManagerEmail(form["BID manager"]);
      const recipients = dedupeEmails([bidManagerEmail]);
      if (recipients.length > 0) {
        try {
          await sendCotationNotification({
            eventType: 'soumission',
            cotationId: editingRow?.ID,
            cotationCode: form.Numero,
            statut: modalMode === 'edit' ? 'Mise à jour AO' : 'Nouvel AO',
            client: form.Client,
            scope: form.type,
            gestionnaire: form["BID manager"],
            referenceEmail: JSON.stringify(referenceMails),
            aoNumber: form.Numero,
            aoClient: form.Client,
            aoType: form.type,
            aoTitle: form.titre,
            dateReception: form["Date reception"] || undefined,
            dateLimite: form["Date limite"] || undefined,
            commentaire: form.commentaire || undefined,
            recipients,
            managerEmail: recipients[0],
          });
        } catch (mailError) {
          console.error('[ao-notification-mail]', mailError);
        }
      }

      setSaveProgress({ percent: 100, step: 'Finalisation...' });
      closeModal();
      await fetchRows();
      Swal.fire('Succes', 'Donnees enregistrees.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Echec de sauvegarde', 'error');
    } finally {
      setSaving(false);
      setSaveProgress({ percent: 0, step: '' });
    }
  };

  const deleteRow = async (row: AORecord) => {
    if (!canDeleteRow) return;
    const confirm = await Swal.fire({ title: 'Supprimer ?', text: `Supprimer l'appel d'offre ${row.Numero || ''} ?`, icon: 'warning', showCancelButton: true, confirmButtonText: 'Supprimer', cancelButtonText: 'Annuler' });
    if (!confirm.isConfirmed) return;
    try {
      const allFiles = [...normalizeFileList(row["fichier attaché"]), ...normalizeFileList(row["fichier soumis"])];
      if (allFiles.length > 0) await supabase.storage.from(BUCKET).remove(allFiles.map((f) => f.path));
      const { error } = await supabase.from('AO').delete().eq('ID', row.ID);
      if (error) throw error;
      await fetchRows();
      Swal.fire('Succes', 'Suppression effectuee.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Echec de suppression', 'error');
    }
  };

  const openContextMenu = (event: React.MouseEvent<HTMLTableRowElement>, row: AORecord) => {
    event.preventDefault();
    setContextMenu({ row, x: event.clientX, y: event.clientY });
  };
  const canViewFileColumns = hasPermission('ao-appels-offres', 'voir_fichiers') || canViewRow;
  const canPreviewFiles = hasPermission('ao-appels-offres', 'visualiser_fichiers') || canViewRow;
  const canOpenContextMenu = hasPermission('ao-appels-offres', 'voir_menu_contextuel') || canViewRow || canEditRow || canDeleteRow;
  const openPreviewFullscreen = async () => {
    try {
      if (iframeContainerRef.current?.requestFullscreen) {
        await iframeContainerRef.current.requestFullscreen();
      }
    } catch (error) {
      console.error('[ao-preview-fullscreen-error]', error);
    }
  };
  const renderFileIcon = (fileName: string) => {
    const ext = getFileExtension(fileName);
    if (['xlsx', 'xls', 'csv'].includes(ext)) return <FileSpreadsheet size={14} className="text-emerald-600" />;
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return <FileImage size={14} className="text-blue-600" />;
    return <FileText size={14} className={`${ext === 'pdf' ? 'text-red-600' : 'text-slate-600'}`} />;
  };

  if (!canView('ao-appels-offres') && !canView('paramettre')) return <AccessDenied message="Vous n'avez pas acces aux appels d'offres." />;

  const total = statsRows.length;
  const inProgress = statsRows.filter((r) => statusFor(r) === 'En cours').length;
  const won = statsRows.filter((r) => statusFor(r) === 'Soumis').length;
  const successRate = total ? Math.round((won / total) * 100) : 0;
  const maxMonthValue = Math.max(...monthlyStatsFiltered, 1);
  const modalReadonly = modalMode === 'view';
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="border border-slate-300 bg-slate-200/80 overflow-hidden">
        <div className="p-3 md:p-4 flex items-center justify-between gap-3">
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">{menuTitle}</h1>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher..."
                className="w-56 md:w-64 pl-9 pr-3 py-1.5 text-xs border border-slate-300 bg-white"
              />
            </div>
            <button onClick={fetchRows} disabled={loading} className="flex items-center gap-2 px-3 py-1.5 text-xs text-white bg-slate-600 hover:bg-slate-500 disabled:opacity-60 rounded-md">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Actualiser
            </button>
            {canCreateRow && <button onClick={openCreateModal} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-white bg-indigo-600 hover:bg-indigo-500 rounded-md"><Plus size={13} />Nouveau</button>}
          </div>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 border border-slate-300 bg-white p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('statistique')}
              className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all duration-200 ${activeTab === 'statistique' ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-md translate-x-0.5' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              Statistique
            </button>
            <button
              onClick={() => setActiveTab('donnees')}
              className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all duration-200 ${activeTab === 'donnees' ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-md translate-x-0.5' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              Données
            </button>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedStatsYear}
              onChange={(e) => setSelectedStatsYear(e.target.value)}
              className="px-2 py-1.5 text-xs border border-slate-300 bg-white rounded-md"
            >
              <option value="all">Année: Toutes</option>
              {statsYears.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            <select
              value={selectedStatsMonth}
              onChange={(e) => setSelectedStatsMonth(e.target.value)}
              className="px-2 py-1.5 text-xs border border-slate-300 bg-white rounded-md"
            >
              <option value="all">Mois: Tous</option>
              <option value="01">Jan</option>
              <option value="02">Fev</option>
              <option value="03">Mar</option>
              <option value="04">Avr</option>
              <option value="05">Mai</option>
              <option value="06">Jun</option>
              <option value="07">Jul</option>
              <option value="08">Aou</option>
              <option value="09">Sep</option>
              <option value="10">Oct</option>
              <option value="11">Nov</option>
              <option value="12">Dec</option>
            </select>
          </div>
        </div>
      </div>

      {activeTab === 'statistique' && (
        <div className="mt-4 grid grid-cols-1 xl:grid-cols-3 gap-4 px-3">
          <div className="border border-slate-200 bg-white p-4 xl:col-span-2">
            <h3 className="font-semibold mb-4">Statistiques des appels d'offres</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-lg border border-slate-200 p-3"><div className="text-slate-500 text-xs">Total</div><div className="text-2xl font-bold">{total}</div></div>
              <div className="rounded-lg border border-slate-200 p-3"><div className="text-slate-500 text-xs">En cours</div><div className="text-2xl font-bold text-blue-600">{inProgress}</div></div>
              <div className="rounded-lg border border-slate-200 p-3"><div className="text-slate-500 text-xs">Envoyés</div><div className="text-2xl font-bold text-emerald-600">{won}</div></div>
              <div className="rounded-lg border border-slate-200 p-3"><div className="text-slate-500 text-xs">Taux de réussite</div><div className="text-2xl font-bold text-violet-600">{successRate}%</div></div>
            </div>
          </div>
          <div className="border border-slate-200 bg-white p-4">
            <h3 className="font-semibold mb-4">Top 10 clients (AO)</h3>
            <div className="space-y-2">
              {top10Clients.length === 0 ? (
                <div className="text-xs text-slate-500">Aucune donnée.</div>
              ) : (
                top10Clients.map((item, index) => (
                  <div key={`${item.client}-${index}`} className="text-xs border border-slate-200 rounded-md p-2 bg-gradient-to-r from-white to-slate-50">
                    <div className="flex items-center justify-between mb-1">
                      <span className="truncate pr-2 font-semibold text-slate-700">{index + 1}. {item.client}</span>
                      <span className="font-bold text-orange-600">{item.total}</span>
                    </div>
                    <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-400 to-red-500"
                        style={{ width: `${(item.total / Math.max(top10Clients[0]?.total || 1, 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="border border-slate-200 bg-white p-4 xl:col-span-3">
            <h3 className="font-semibold mb-4">Evolution mensuelle</h3>
            <div
              className="grid gap-1 items-end h-40"
              style={{ gridTemplateColumns: `repeat(${Math.max(monthlyStatsFiltered.length, 1)}, minmax(0, 1fr))` }}
            >
              {monthlyStatsFiltered.map((value, index) => (
                <div key={index} className="flex flex-col items-center gap-2">
                  <div className="w-full bg-indigo-100 border border-indigo-300 rounded-t relative" style={{ height: `${(value / maxMonthValue) * 120 + 4}px` }}>
                    <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-semibold text-slate-700">{value}</span>
                  </div>
                  <span className="text-[9px] text-slate-500 leading-none">{evolutionLabels[index]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'donnees' && (
        <div className="mx-3 border-x-0 border-b-0 border-t border-slate-200 bg-white overflow-hidden min-h-[calc(100vh-150px)]">
          <div>
            <table className="w-full table-fixed text-sm">
              <thead className="bg-slate-50">
                <tr className="text-slate-700">
                  <th className="w-[16%] px-3 py-2 text-left">Reference</th>
                  <th className="w-[20%] px-3 py-2 text-left">Client</th>
                  <th className="w-[12%] px-3 py-2 text-left">Date de réception</th>
                  <th className="w-[16%] px-3 py-2 text-left">Date limite</th>
                  <th className="w-[10%] px-3 py-2 text-left">Date d'envoi</th>
                  <th className="w-[10%] px-3 py-2 text-left">TT</th>
                  <th className="w-[14%] px-3 py-2 text-left">BID manager</th>
                  <th className="w-[9%] px-3 py-2 text-left">Statut</th>
                  {canViewFileColumns && <th className="w-[7%] px-3 py-2 text-center">Fichier</th>}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={canViewFileColumns ? 8 : 7} className="px-3 py-10 text-center text-slate-500">Chargement...</td></tr>
                ) : filteredRows.length === 0 ? (
                  <tr><td colSpan={canViewFileColumns ? 8 : 7} className="px-3 py-2"><AnimatedEmptyState compact /></td></tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr
                      key={String(row.ID)}
                      onContextMenu={(event) => {
                        if (!canOpenContextMenu) return;
                        openContextMenu(event, row);
                      }}
                      className="border-t border-slate-200 hover:bg-slate-50 transition-transform duration-200 hover:scale-[1.01]"
                    >
                      <td className="px-3 py-2 text-xs font-semibold text-slate-700">
                        <button
                          type="button"
                          className="hover:underline text-left"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEditModal(row, 'view');
                          }}
                        >
                          {row.Numero || '-'}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          className="font-semibold text-blue-700 truncate hover:underline text-left"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEditModal(row, 'view');
                          }}
                        >
                          {row.Client || '-'}
                        </button>
                        <div className="text-xs text-slate-500 truncate">{row.titre || '-'}</div>
                      </td>
                      <td className="px-3 py-2 text-xs">{toDateDisplay(row["Date reception"])}</td>
                      <td className="px-3 py-2 text-xs">
                        <span className={`inline-flex px-2 py-1 rounded-full border ${deadlineMeta(row).badge}`}>
                          {deadlineMeta(row).text}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-xs">{toDateDisplay(row["Date envoi"])}</td>
                      <td className="px-3 py-2 text-xs">
                        <span className={ttFor(row).color}>{ttFor(row).label}</span>
                      </td>
                      <td className="px-3 py-2">{row["BID manager"] || '-'}</td>
                      <td className="px-3 py-2"><span className="px-2 py-1 rounded-full text-xs bg-indigo-100 border border-indigo-300">{statusFor(row)}</span></td>
                      {canViewFileColumns && (
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            disabled={!canPreviewFiles || (normalizeFileList(row["fichier attaché"]).length === 0 && normalizeFileList(row["fichier soumis"]).length === 0)}
                            onClick={(event) => {
                              event.stopPropagation();
                              setIsAttachExpanded(true);
                              setIsSubmitExpanded(true);
                              const firstFile = normalizeFileList(row["fichier attaché"])[0] || normalizeFileList(row["fichier soumis"])[0] || null;
                              setFilePreviewModal({ row, activeFile: firstFile });
                            }}
                            className="inline-flex items-center justify-center p-1 rounded hover:bg-slate-100 disabled:opacity-40"
                          >
                            <FileText size={16} className="text-red-600" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {contextMenu && canOpenContextMenu && (
        <div
          className="fixed z-[90] min-w-56 rounded-lg border border-slate-200 bg-white shadow-xl origin-top-left animate-in fade-in zoom-in-95"
          style={{ top: contextMenu.y, left: contextMenu.x }}
        >
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200">
            <div className="w-1.5 h-8 rounded bg-slate-300" />
            <div>
              <div className="text-xs text-slate-500">AO</div>
              <div className="text-sm font-semibold text-slate-800">{contextMenu.row.Numero || 'Sans reference'}</div>
            </div>
          </div>
          <div className="p-1">
            {canViewRow && (
              <button
                type="button"
                onClick={() => { openEditModal(contextMenu.row, 'view'); setContextMenu(null); }}
                className="w-full text-left px-3 py-2 text-sm rounded hover:bg-slate-50 transition-transform duration-150 hover:scale-[1.02]"
              >
                Voir
              </button>
            )}
            {canEditRow && (
              <button
                type="button"
                onClick={() => { openEditModal(contextMenu.row, 'edit'); setContextMenu(null); }}
                className="w-full text-left px-3 py-2 text-sm rounded hover:bg-blue-50 text-blue-700 transition-transform duration-150 hover:scale-[1.02]"
              >
                Modifier
              </button>
            )}
            {canDeleteRow && (
              <button
                type="button"
                onClick={() => { deleteRow(contextMenu.row); setContextMenu(null); }}
                className="w-full text-left px-3 py-2 text-sm rounded hover:bg-red-50 text-red-700 transition-transform duration-150 hover:scale-[1.02]"
              >
                Supprimer
              </button>
            )}
            {canPreviewFiles && (
              <button
                type="button"
                onClick={() => {
                  setIsAttachExpanded(true);
                  setIsSubmitExpanded(true);
                  const firstFile = normalizeFileList(contextMenu.row["fichier attaché"])[0] || normalizeFileList(contextMenu.row["fichier soumis"])[0] || null;
                  setFilePreviewModal({ row: contextMenu.row, activeFile: firstFile });
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-2 text-sm rounded hover:bg-slate-50 transition-transform duration-150 hover:scale-[1.02]"
              >
                Visualiser fichiers
              </button>
            )}
          </div>
        </div>
      )}

      {filePreviewModal && (
        <div className="fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-6xl h-[84vh] bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm">Fichiers AO - {filePreviewModal.row.Numero || 'Sans reference'}</h3>
              <button onClick={() => setFilePreviewModal(null)} className="p-1 rounded hover:bg-slate-100"><X size={16} /></button>
            </div>
            <div className="flex-1 grid grid-cols-[30%_70%] min-h-0">
              <div className="border-r border-slate-200 overflow-y-auto p-3 text-xs">
                <button
                  type="button"
                  onClick={() => setIsAttachExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded bg-slate-50 border border-slate-200 font-semibold"
                >
                  <span>Document d'AO ({normalizeFileList(filePreviewModal.row["fichier attaché"]).length})</span>
                  <ChevronDown size={14} className={`${isAttachExpanded ? '' : '-rotate-90'} transition-transform`} />
                </button>
                {isAttachExpanded && (
                  <div className="mt-1 mb-3 space-y-1">
                    {normalizeFileList(filePreviewModal.row["fichier attaché"]).map((file) => (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setFilePreviewModal((prev) => (prev ? { ...prev, activeFile: file } : prev))}
                        className={`w-full text-left px-2 py-1.5 rounded border ${filePreviewModal.activeFile?.path === file.path ? 'bg-orange-50 border-orange-300' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                      >
                        <span className="flex items-center gap-2">
                          {renderFileIcon(file.name)}
                          <span className="truncate">{file.name}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsSubmitExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded bg-slate-50 border border-slate-200 font-semibold"
                >
                  <span>Offre Finale ({normalizeFileList(filePreviewModal.row["fichier soumis"]).length})</span>
                  <ChevronDown size={14} className={`${isSubmitExpanded ? '' : '-rotate-90'} transition-transform`} />
                </button>
                {isSubmitExpanded && (
                  <div className="mt-1 space-y-1">
                    {normalizeFileList(filePreviewModal.row["fichier soumis"]).map((file) => (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setFilePreviewModal((prev) => (prev ? { ...prev, activeFile: file } : prev))}
                        className={`w-full text-left px-2 py-1.5 rounded border ${filePreviewModal.activeFile?.path === file.path ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                      >
                        <span className="flex items-center gap-2">
                          {renderFileIcon(file.name)}
                          <span className="truncate">{file.name}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="p-2 bg-slate-50 min-h-0 flex flex-col gap-2">
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={openPreviewFullscreen}
                    disabled={!filePreviewModal.activeFile?.url}
                    className="px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50"
                  >
                    Plein écran
                  </button>
                  <a
                    href={filePreviewModal.activeFile?.url || '#'}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className={`px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-100 ${filePreviewModal.activeFile?.url ? '' : 'pointer-events-none opacity-50'}`}
                  >
                    Télécharger
                  </a>
                </div>
                <div ref={iframeContainerRef} className="min-h-0 flex-1">
                {filePreviewModal.activeFile?.url ? (
                  <iframe
                    src={getPreviewUrl(filePreviewModal.activeFile)}
                    title={filePreviewModal.activeFile.name}
                    className="w-full h-full border border-slate-200 bg-white"
                    allowFullScreen
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-sm text-slate-500">
                    Aucun fichier a visualiser.
                  </div>
                )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[92vh] rounded-xl border border-slate-200 bg-white flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h2 className="font-semibold">{modalMode === 'create' ? "Nouvel Appel d'Offre" : modalMode === 'view' ? "Detail Appel d'Offre" : "Modifier Appel d'Offre"}</h2>
              <button onClick={closeModal} className="p-1 rounded hover:bg-slate-100"><X size={16} /></button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto text-sm">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div><label className="block text-xs font-semibold mb-1">N° Appel d'Offre</label><input disabled={modalReadonly} className="w-full border border-slate-200 rounded px-2.5 py-2" value={form.Numero} onChange={(e) => setForm((p) => ({ ...p, Numero: e.target.value }))} /></div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Client / Partenaire</label>
                  <div className="relative">
                    <input
                      disabled={modalReadonly}
                      className="w-full border border-slate-200 rounded px-2.5 py-2 focus:ring-2 focus:ring-orange-400/40 focus:border-orange-400"
                      value={form.Client}
                      onFocus={() => setShowClientSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowClientSuggestions(false), 120)}
                      onChange={(e) => { setForm((p) => ({ ...p, Client: e.target.value })); setShowClientSuggestions(true); }}
                    />
                    {!modalReadonly && showClientSuggestions && filteredClientSuggestions.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                        {filteredClientSuggestions.map((item) => (
                          <button
                            key={item}
                            type="button"
                            className="w-full text-left px-3 py-2 text-xs hover:bg-orange-50"
                            onMouseDown={() => { setForm((p) => ({ ...p, Client: item })); setShowClientSuggestions(false); }}
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Type</label>
                  <select disabled={modalReadonly} className="w-full border border-slate-200 rounded px-2.5 py-2" value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}>
                    <option value="">Selectionner</option><option value="AO">AO</option><option value="AMI">AMI</option><option value="MODEL EXCEL">MODEL EXCEL</option>
                  </select>
                </div>
                <div className="md:col-span-2"><label className="block text-xs font-semibold mb-1">Titre</label><input disabled={modalReadonly} className="w-full border border-slate-200 rounded px-2.5 py-2" value={form.titre} onChange={(e) => setForm((p) => ({ ...p, titre: e.target.value }))} /></div>
                <div>
                  <label className="block text-xs font-semibold mb-1">BID Manager</label>
                  <div className="relative">
                    <input
                      disabled={modalReadonly}
                      className="w-full border border-slate-200 rounded px-2.5 py-2 focus:ring-2 focus:ring-indigo-400/40 focus:border-indigo-400"
                      value={form["BID manager"]}
                      onFocus={() => setShowManagerSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowManagerSuggestions(false), 120)}
                      onChange={(e) => { setForm((p) => ({ ...p, "BID manager": e.target.value })); setShowManagerSuggestions(true); }}
                    />
                    {!modalReadonly && showManagerSuggestions && filteredManagerSuggestions.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                        {filteredManagerSuggestions.map((item) => (
                          <button
                            key={item}
                            type="button"
                            className="w-full text-left px-3 py-2 text-xs hover:bg-indigo-50"
                            onMouseDown={() => { setForm((p) => ({ ...p, "BID manager": item })); setShowManagerSuggestions(false); }}
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div><label className="block text-xs font-semibold mb-1">Date de reception</label><input disabled={modalReadonly} type="date" className="w-full border border-slate-200 rounded px-2.5 py-2" value={toDateInput(form["Date reception"])} onChange={(e) => setForm((p) => ({ ...p, "Date reception": e.target.value || null }))} /></div>
                <div><label className="block text-xs font-semibold mb-1">Date d'envoi</label><input disabled={modalReadonly} type="date" className="w-full border border-slate-200 rounded px-2.5 py-2" value={toDateInput(form["Date envoi"])} onChange={(e) => setForm((p) => ({ ...p, "Date envoi": e.target.value || null }))} /></div>
                <div><label className="block text-xs font-semibold mb-1">Date limite</label><input disabled={modalReadonly} type="date" className="w-full border border-slate-200 rounded px-2.5 py-2" value={toDateInput(form["Date limite"])} onChange={(e) => setForm((p) => ({ ...p, "Date limite": e.target.value || null }))} /></div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-xs font-semibold mb-2">Reference mail (titre, email)</div>
                {!modalReadonly && (
                  <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 mb-2">
                    <input className="border border-slate-200 rounded px-2.5 py-2 text-xs" placeholder="Titre" value={refDraft.titre} onChange={(e) => setRefDraft((p) => ({ ...p, titre: e.target.value }))} />
                    <input className="border border-slate-200 rounded px-2.5 py-2 text-xs" placeholder="Email" value={refDraft.email} onChange={(e) => setRefDraft((p) => ({ ...p, email: e.target.value }))} />
                    <button type="button" className="px-3 py-2 rounded bg-slate-900 text-white text-xs" onClick={() => { if (!refDraft.titre || !refDraft.email) return; setReferenceMails((p) => [...p, refDraft]); setRefDraft({ titre: '', email: '' }); }}>Ajouter</button>
                  </div>
                )}
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-xs"><tr><th className="px-2 py-1 text-left">Titre</th><th className="px-2 py-1 text-left">Email</th>{!modalReadonly && <th className="px-2 py-1 text-right">Action</th>}</tr></thead>
                  <tbody>
                    {referenceMails.length === 0 ? (
                      <tr><td colSpan={modalReadonly ? 2 : 3} className="px-2 py-2 text-slate-500 text-xs">Aucune reference</td></tr>
                    ) : (
                      referenceMails.map((item, idx) => (
                        <tr key={`${item.email}-${idx}`} className="border-t border-slate-200 text-xs">
                          <td className="px-2 py-1">{item.titre}</td><td className="px-2 py-1">{item.email}</td>
                          {!modalReadonly && <td className="px-2 py-1 text-right"><button className="text-red-600 inline-flex items-center justify-center p-1 rounded hover:bg-red-50" onClick={() => setReferenceMails((p) => p.filter((_, i) => i !== idx))}><Trash2 size={13} /></button></td>}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div><label className="block text-xs font-semibold mb-1">Commentaire</label><textarea disabled={modalReadonly} className="w-full border border-slate-200 rounded px-2.5 py-2 text-xs" rows={3} value={form.commentaire || ''} onChange={(e) => setForm((p) => ({ ...p, commentaire: e.target.value }))} /></div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-xs font-semibold mb-2">Document d'AO</div>
                  {!modalReadonly && <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded bg-slate-900 text-white cursor-pointer"><Upload size={13} />Ajouter<input type="file" multiple className="hidden" onChange={(e) => setAttachPending((p) => [...p, ...Array.from(e.target.files || [])])} /></label>}
                  <div className="mt-2 space-y-1 text-xs">
                    {normalizeFileList(form["fichier attaché"]).map((file) => (
                      <div key={file.path} className="flex items-center justify-between gap-2 bg-slate-50 px-2 py-1 rounded border border-slate-200">
                        <a href={file.url} target="_blank" rel="noreferrer" className="truncate hover:underline">{file.name}</a>
                        {!modalReadonly && <button className="text-red-600 inline-flex items-center justify-center p-1 rounded hover:bg-red-50" onClick={() => { setRemovedAttachPaths((p) => [...p, file.path]); setForm((p) => ({ ...p, "fichier attaché": normalizeFileList(p["fichier attaché"]).filter((f) => f.path !== file.path) })); }}><Trash2 size={13} /></button>}
                      </div>
                    ))}
                    {attachPending.map((file, i) => <div key={`${file.name}-${i}`} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-50 border border-slate-200"><span>{file.name}</span>{!modalReadonly && <button className="text-red-600 inline-flex items-center justify-center p-1 rounded hover:bg-red-50" onClick={() => setAttachPending((p) => p.filter((_, idx) => idx !== i))}><Trash2 size={13} /></button>}</div>)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-xs font-semibold mb-2">Offre Finale</div>
                  {!modalReadonly && <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded bg-slate-900 text-white cursor-pointer"><Upload size={13} />Ajouter<input type="file" multiple className="hidden" onChange={(e) => setSubmitPending((p) => [...p, ...Array.from(e.target.files || [])])} /></label>}
                  <div className="mt-2 space-y-1 text-xs">
                    {normalizeFileList(form["fichier soumis"]).map((file) => (
                      <div key={file.path} className="flex items-center justify-between gap-2 bg-slate-50 px-2 py-1 rounded border border-slate-200">
                        <a href={file.url} target="_blank" rel="noreferrer" className="truncate hover:underline">{file.name}</a>
                        {!modalReadonly && <button className="text-red-600 inline-flex items-center justify-center p-1 rounded hover:bg-red-50" onClick={() => { setRemovedSubmitPaths((p) => [...p, file.path]); setForm((p) => ({ ...p, "fichier soumis": normalizeFileList(p["fichier soumis"]).filter((f) => f.path !== file.path) })); }}><Trash2 size={13} /></button>}
                      </div>
                    ))}
                    {submitPending.map((file, i) => <div key={`${file.name}-${i}`} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-50 border border-slate-200"><span>{file.name}</span>{!modalReadonly && <button className="text-red-600 inline-flex items-center justify-center p-1 rounded hover:bg-red-50" onClick={() => setSubmitPending((p) => p.filter((_, idx) => idx !== i))}><Trash2 size={13} /></button>}</div>)}
                  </div>
                </div>
              </div>
            </div>
            <div className="px-4 py-3 border-t border-slate-200 flex justify-end gap-2 shrink-0">
              {saving && (
                <div className="mr-auto flex-1 max-w-md">
                  <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                    <span className="truncate pr-2">{saveProgress.step || 'Enregistrement en cours...'}</span>
                    <span className="font-semibold">{saveProgress.percent}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-red-500 transition-all duration-400 ease-out"
                      style={{ width: `${saveProgress.percent}%` }}
                    />
                  </div>
                </div>
              )}
              <button onClick={closeModal} className="px-4 py-2 rounded-lg text-xs border border-slate-200 bg-white hover:bg-slate-50">Annuler</button>
              {!modalReadonly && (
                <button onClick={saveRow} disabled={saving} className="px-4 py-2 rounded-lg text-xs text-white bg-red-600 hover:bg-red-500 disabled:opacity-70 inline-flex items-center gap-2">
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
