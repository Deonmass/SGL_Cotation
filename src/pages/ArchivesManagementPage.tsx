import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, RefreshCw, Search, Upload, FolderTree, FileText, ChevronDown, ChevronRight, FileImage, FileSpreadsheet, FileType2, FileArchive, Trash2, Loader2 } from 'lucide-react';
import Swal from 'sweetalert2';
import { supabase } from '../services/supabase';
import { usePermission } from '../hooks/usePermission';
import AccessDenied from '../components/AccessDenied';

type ArchiveFile = {
  path: string;
  name: string;
  ext: string;
  year?: number | null;
  client?: string | null;
  indexed_content?: string | null;
  relative_path?: string | null;
  root_folder?: string | null;
};

type Props = {
  activeMenu?: string;
  menuTitle?: string;
};

type UploadedTile = {
  id: string;
  name: string;
  x: number;
  y: number;
  settled: boolean;
};

type UploadIssue = {
  id: string;
  file: File;
  bucket: 'ArchiveCotation' | 'ArchiveAO';
  folderPrefix: string;
  currentName: string;
  suggestedName?: string;
  autoRenamed?: boolean;
  error: string;
};

type AoTreeNode = {
  name: string;
  path: string;
  folders: AoTreeNode[];
  files: ArchiveFile[];
};

const textExtensions = new Set(['txt', 'csv', 'json', 'xml', 'md', 'log']);

const extOf = (name: string) => {
  const p = name.toLowerCase().split('.');
  return p.length > 1 ? p[p.length - 1] : '';
};

const iconForExt = (ext: string) => {
  if (['pdf'].includes(ext)) return 'PDF';
  if (['xlsx', 'xls', 'csv'].includes(ext)) return 'Excel';
  if (['doc', 'docx'].includes(ext)) return 'Word';
  if (['ppt', 'pptx'].includes(ext)) return 'PowerPoint';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return 'Image';
  if (['zip', 'rar', '7z', 'gz'].includes(ext)) return 'Archive';
  return ext.toUpperCase() || 'FILE';
};

const extColorClasses = (ext: string) => {
  if (ext === 'pdf') return 'bg-rose-50 text-rose-700 border-rose-100';
  if (['xlsx', 'xls', 'csv'].includes(ext)) return 'bg-emerald-50 text-emerald-700 border-emerald-100';
  if (['doc', 'docx'].includes(ext)) return 'bg-blue-50 text-blue-700 border-blue-100';
  if (['ppt', 'pptx'].includes(ext)) return 'bg-orange-50 text-orange-700 border-orange-100';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return 'bg-indigo-50 text-indigo-700 border-indigo-100';
  if (['zip', 'rar', '7z', 'gz'].includes(ext)) return 'bg-slate-50 text-slate-700 border-slate-100';
  return 'bg-slate-50 text-slate-700 border-slate-200';
};

const extCardVisual = (ext: string) => {
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) {
    return { tile: 'bg-white border-blue-200 text-black', iconBg: 'bg-blue-100', watermark: 'text-blue-300/70', Icon: FileImage };
  }
  if (ext === 'pdf') {
    return { tile: 'bg-white border-red-200 text-black', iconBg: 'bg-red-100', watermark: 'text-red-300/70', Icon: FileType2 };
  }
  if (['xlsx', 'xls', 'csv'].includes(ext)) {
    return { tile: 'bg-white border-emerald-200 text-black', iconBg: 'bg-emerald-100', watermark: 'text-emerald-300/70', Icon: FileSpreadsheet };
  }
  if (['ppt', 'pptx'].includes(ext)) {
    return { tile: 'bg-white border-orange-200 text-black', iconBg: 'bg-orange-100', watermark: 'text-orange-300/70', Icon: FileText };
  }
  if (['doc', 'docx'].includes(ext)) {
    return { tile: 'bg-white border-indigo-200 text-black', iconBg: 'bg-indigo-100', watermark: 'text-indigo-300/70', Icon: FileText };
  }
  if (['zip', 'rar', '7z', 'gz'].includes(ext)) {
    return { tile: 'bg-white border-slate-200 text-black', iconBg: 'bg-slate-100', watermark: 'text-slate-300/70', Icon: FileArchive };
  }
  return { tile: 'bg-white border-slate-200 text-black', iconBg: 'bg-slate-100', watermark: 'text-slate-300/70', Icon: FileText };
};

const getFileIconMeta = (ext: string) => {
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return { Icon: FileImage, color: 'text-blue-600' };
  if (ext === 'pdf') return { Icon: FileType2, color: 'text-red-600' };
  if (['xlsx', 'xls', 'csv'].includes(ext)) return { Icon: FileSpreadsheet, color: 'text-emerald-600' };
  if (['ppt', 'pptx'].includes(ext)) return { Icon: FileText, color: 'text-orange-600' };
  if (['doc', 'docx'].includes(ext)) return { Icon: FileText, color: 'text-indigo-600' };
  if (['zip', 'rar', '7z', 'gz'].includes(ext)) return { Icon: FileArchive, color: 'text-slate-600' };
  return { Icon: FileText, color: 'text-slate-600' };
};

const getOfficePreviewUrl = (url: string, ext: string) => {
  if (['xlsx', 'xls', 'csv', 'doc', 'docx', 'ppt', 'pptx'].includes(ext)) {
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;
  }
  return url;
};

const normalizeStorageName = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, '_')
    .replace(/[\\/]+/g, '_')
    .replace(/[#%?&]+/g, '_')
    .replace(/[^a-zA-Z0-9._\-\s()]+/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/[\u0000-\u001f\u007f]+/g, '')
    .trim();

const isInvalidKeyError = (message: string) => (message || '').toLowerCase().includes('invalid key');

async function compressFileIfPossible(file: File): Promise<File> {
  try {
    const compressionCtor = (window as Window & { CompressionStream?: new (format: string) => TransformStream }).CompressionStream;
    if (!compressionCtor) return file;
    if (!textExtensions.has(extOf(file.name))) return file;
    const cs = new compressionCtor('gzip');
    const compressed = await new Response(file.stream().pipeThrough(cs)).blob();
    return new File([compressed], `${file.name}.gz`, { type: 'application/gzip' });
  } catch {
    return file;
  }
}

export default function ArchivesManagementPage({ activeMenu = 'ao-archives-cotations', menuTitle = 'Archives' }: Props) {
  const { canView } = usePermission();
  const canAccess = canView('ao-archives') || canView('ao-cotations') || canView('ao-appels-offres') || canView('paramettre');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [contentSearchLoading, setContentSearchLoading] = useState(false);
  const [items, setItems] = useState<ArchiveFile[]>([]);
  const [contentByPath, setContentByPath] = useState<Record<string, string>>({});
  const [previewModal, setPreviewModal] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadCurrentFile, setUploadCurrentFile] = useState('');
  const [uploadedNames, setUploadedNames] = useState<string[]>([]);
  const [uploadedTiles, setUploadedTiles] = useState<UploadedTile[]>([]);
  const [uploadIssues, setUploadIssues] = useState<UploadIssue[]>([]);
  const [retryingIssueId, setRetryingIssueId] = useState<string | null>(null);
  const [cotationFolder, setCotationFolder] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [expandedRoots, setExpandedRoots] = useState<Record<string, boolean>>({});
  const [expandedAoNodes, setExpandedAoNodes] = useState<Record<string, boolean>>({});
  const [selectedAoFolder, setSelectedAoFolder] = useState<string>('');
  const aoFolderInputRef = useRef<HTMLInputElement | null>(null);
  const cancelUploadRef = useRef(false);

  const [archiveTab, setArchiveTab] = useState<'donnees' | 'upload'>(activeMenu.endsWith('-upload') ? 'upload' : 'donnees');
  const isCotation = activeMenu.startsWith('ao-archives-cotations');
  const isUpload = archiveTab === 'upload';
  const bucket = isCotation ? 'ArchiveCotation' : 'ArchiveAO';

  const canContentSearchExt = (ext: string) => textExtensions.has((ext || '').toLowerCase());

  useEffect(() => {
    setArchiveTab(activeMenu.endsWith('-upload') ? 'upload' : 'donnees');
  }, [activeMenu]);

  const listBucketFilesRecursive = async (basePath = ''): Promise<ArchiveFile[]> => {
    const { data, error } = await supabase.storage.from(bucket).list(basePath, {
      limit: 1000,
      offset: 0,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) throw error;
    const result: ArchiveFile[] = [];
    for (const entry of data || []) {
      const currentPath = basePath ? `${basePath}/${entry.name}` : entry.name;
      const isFolder = !entry.id;
      if (isFolder) {
        const nested = await listBucketFilesRecursive(currentPath);
        result.push(...nested);
        continue;
      }
      const parts = currentPath.split('/');
      const yearValue = Number(parts[0]);
      const maybeYear = Number.isFinite(yearValue) ? yearValue : null;
      result.push({
        path: currentPath,
        name: entry.name,
        ext: extOf(entry.name),
        year: maybeYear,
        client: maybeYear ? (parts[1] || 'General') : null,
        indexed_content: null,
        relative_path: currentPath,
        root_folder: parts[0] || 'Racine',
      });
    }
    return result;
  };

  const fetchItems = async () => {
    setLoading(true);
    try {
      const storageItems = await listBucketFilesRecursive('');
      setItems(storageItems);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Impossible de charger les archives';
      Swal.fire('Erreur', message, 'error');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMenu]);

  useEffect(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return;
    let cancelled = false;
    const run = async () => {
      setContentSearchLoading(true);
      try {
        const candidates = items
          .filter((item) => canContentSearchExt(item.ext))
          .filter((item) => !contentByPath[item.path])
          .slice(0, 120);
        for (const item of candidates) {
          if (cancelled) break;
          const { data, error } = await supabase.storage.from(bucket).download(item.path);
          if (error || !data) continue;
          const text = (await data.text()).slice(0, 50000);
          if (cancelled) break;
          setContentByPath((prev) => ({ ...prev, [item.path]: text.toLowerCase() }));
        }
      } finally {
        if (!cancelled) setContentSearchLoading(false);
      }
    };
    const timer = setTimeout(run, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, items, bucket, contentByPath]);

  useEffect(() => {
    if (!isCotation && isUpload && aoFolderInputRef.current) {
      aoFolderInputRef.current.setAttribute('webkitdirectory', '');
      aoFolderInputRef.current.setAttribute('directory', '');
      aoFolderInputRef.current.setAttribute('mozdirectory', '');
    }
  }, [isCotation, isUpload]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return items;
    return items.filter((item) =>
      [item.name, item.path, item.client, String(item.year || ''), item.indexed_content || '', contentByPath[item.path] || '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [items, search, contentByPath]);

  const groupedByYearClient = useMemo(() => {
    if (!isCotation) return [];
    const map = new Map<string, ArchiveFile[]>();
    filtered.forEach((item) => {
      const key = `${item.year || 'Sans année'}__${item.client || 'Sans client'}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    });
    return Array.from(map.entries());
  }, [filtered, isCotation]);

  const aoTree = useMemo(() => {
    if (isCotation) return [];
    const nodes = new Map<string, ArchiveFile[]>();
    filtered.forEach((item) => {
      const root = item.root_folder || item.path.split('/')[0] || 'Racine';
      if (!nodes.has(root)) nodes.set(root, []);
      nodes.get(root)!.push(item);
    });
    return Array.from(nodes.entries());
  }, [filtered, isCotation]);

  const aoTreeRoots = useMemo(() => {
    if (isCotation) return [] as AoTreeNode[];
    const rootMap = new Map<string, AoTreeNode>();
    const getOrCreateFolder = (parent: AoTreeNode, name: string, path: string) => {
      let found = parent.folders.find((f) => f.name === name && f.path === path);
      if (!found) {
        found = { name, path, folders: [], files: [] };
        parent.folders.push(found);
      }
      return found;
    };

    filtered.forEach((file) => {
      if (file.name === '.keep') return;
      const parts = file.path.split('/').filter(Boolean);
      if (parts.length === 0) return;
      const rootName = parts[0];
      if (!rootMap.has(rootName)) {
        rootMap.set(rootName, { name: rootName, path: rootName, folders: [], files: [] });
      }
      let current = rootMap.get(rootName)!;
      let currentPath = rootName;
      for (let i = 1; i < parts.length - 1; i += 1) {
        currentPath = `${currentPath}/${parts[i]}`;
        current = getOrCreateFolder(current, parts[i], currentPath);
      }
      current.files.push(file);
    });

    const sortNode = (node: AoTreeNode) => {
      node.folders.sort((a, b) => a.name.localeCompare(b.name));
      node.files.sort((a, b) => a.name.localeCompare(b.name));
      node.folders.forEach(sortNode);
    };
    const roots = Array.from(rootMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    roots.forEach(sortNode);
    return roots;
  }, [filtered, isCotation]);

  const aoFilesForSelectedFolder = useMemo(() => {
    if (isCotation) return [];
    if (!selectedAoFolder) return [];
    return filtered.filter((item) => {
      if (item.name === '.keep') return false;
      const folderPath = item.path.includes('/') ? item.path.split('/').slice(0, -1).join('/') : (item.root_folder || 'Racine');
      return folderPath === selectedAoFolder;
    });
  }, [filtered, isCotation, selectedAoFolder]);

  const selectedAoNode = useMemo(() => {
    if (isCotation || !selectedAoFolder) return null;
    const walk = (nodes: AoTreeNode[]): AoTreeNode | null => {
      for (const node of nodes) {
        if (node.path === selectedAoFolder) return node;
        const found = walk(node.folders);
        if (found) return found;
      }
      return null;
    };
    return walk(aoTreeRoots);
  }, [isCotation, selectedAoFolder, aoTreeRoots]);

  const cotationFolders = useMemo(() => {
    if (!isCotation) return [];
    const folders = new Set<string>();
    items.forEach((item) => {
      const parts = item.path.split('/');
      if (parts.length > 1) {
        folders.add(parts.slice(0, -1).join('/'));
      }
    });
    return Array.from(folders).sort((a, b) => a.localeCompare(b));
  }, [items, isCotation]);

  const cotationByRoot = useMemo(() => {
    if (!isCotation) return [];
    const map = new Map<string, ArchiveFile[]>();
    filtered.forEach((item) => {
      if (item.name === '.keep') return;
      const root = item.root_folder || item.path.split('/')[0] || 'Racine';
      if (!map.has(root)) map.set(root, []);
      map.get(root)!.push(item);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered, isCotation]);

  useEffect(() => {
    if (!isCotation) return;
    setExpandedRoots((prev) => {
      const next = { ...prev };
      for (const [root] of cotationByRoot) {
        if (typeof next[root] === 'undefined') {
          next[root] = true;
        }
      }
      return next;
    });
  }, [cotationByRoot, isCotation]);

  useEffect(() => {
    if (isCotation) return;
    setExpandedAoNodes((prev) => ({ ...prev }));
    if (!selectedAoFolder && aoTreeRoots.length > 0) {
      setSelectedAoFolder(aoTreeRoots[0].path);
    }
  }, [isCotation, aoTreeRoots, selectedAoFolder]);

  const handleUploadCotation = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    cancelUploadRef.current = false;
    setUploading(true);
    setUploadPercent(0);
    setUploadCurrentFile('');
    setUploadedNames([]);
    setUploadedTiles([]);
    setUploadIssues([]);
    try {
      const filesArray = Array.from(files);
      const seenBatch = new Set<string>();
      let uploadedCount = 0;
      let renamedCount = 0;
      let skippedCount = 0;
      let errorCount = 0;
      for (let i = 0; i < filesArray.length; i += 1) {
        if (cancelUploadRef.current) break;
        const rawFile = filesArray[i];
        setUploadCurrentFile(rawFile.name);
        const file = await compressFileIfPossible(rawFile);
        const year = new Date().getFullYear();
        const client = 'General';
        const folder = cotationFolder.trim().replace(/^\/+|\/+$/g, '');
        const prefix = folder ? folder : `${year}/${client}`;
        const safeName = normalizeStorageName(file.name);
        const originalPath = `${prefix}/${safeName}`;
        if (seenBatch.has(originalPath)) {
          skippedCount += 1;
          setUploadIssues((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${i}-dup`,
              file: rawFile,
              bucket: 'ArchiveCotation',
              folderPrefix: prefix,
              currentName: safeName,
              error: 'Doublon détecté dans le lot (même dossier + même nom).',
            },
          ]);
          setUploadPercent(Math.round(((i + 1) / filesArray.length) * 100));
          continue;
        }
        seenBatch.add(originalPath);

        let finalPath = originalPath;
        let uploaded = false;
        for (let attempt = 0; attempt < 50; attempt += 1) {
          const { error: uploadError } = await supabase.storage.from('ArchiveCotation').upload(finalPath, file, { upsert: false });
          if (!uploadError) {
            uploaded = true;
            if (attempt > 0) renamedCount += 1;
            uploadedCount += 1;
            break;
          }
          const msg = (uploadError.message || '').toLowerCase();
          const isConflict = msg.includes('already exists') || msg.includes('duplicate') || msg.includes('409');
          if (!isConflict) {
            errorCount += 1;
            const rawError = uploadError.message || "Erreur d'upload inconnue.";
            const suggestedName = isInvalidKeyError(rawError) ? normalizeStorageName(rawFile.name) : undefined;
            setUploadIssues((prev) => [
              ...prev,
              {
                id: `${Date.now()}-${i}-err`,
                file: rawFile,
                bucket: 'ArchiveCotation',
                folderPrefix: prefix,
                currentName: suggestedName || safeName,
                suggestedName,
                error: rawError,
              },
            ]);
            break;
          }
          const dotIndex = safeName.lastIndexOf('.');
          const base = dotIndex > 0 ? safeName.slice(0, dotIndex) : safeName;
          const ext = dotIndex > 0 ? safeName.slice(dotIndex) : '';
          finalPath = `${prefix}/${base} (${attempt + 1})${ext}`;
        }
        if (!uploaded) {
          skippedCount += 1;
          setUploadIssues((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${i}-conflict`,
              file: rawFile,
              bucket: 'ArchiveCotation',
              folderPrefix: prefix,
              currentName: safeName,
              error: 'Conflit de nom persistant après plusieurs tentatives.',
            },
          ]);
        }
        setUploadedNames((prev) => [rawFile.name, ...prev].slice(0, 8));
        const tileId = `${Date.now()}-${i}-${rawFile.name}`;
        const x = 4 + (Math.random() * 82);
        const y = 10 + (Math.random() * 72);
        setUploadedTiles((prev) => [...prev.slice(-39), { id: tileId, name: rawFile.name, x, y, settled: false }]);
        setTimeout(() => {
          setUploadedTiles((prev) => prev.map((tile) => (tile.id === tileId ? { ...tile, settled: true } : tile)));
        }, 40);
        setUploadPercent(Math.round(((i + 1) / filesArray.length) * 100));
      }
      await fetchItems();
      Swal.fire(
        cancelUploadRef.current ? 'Upload annulé' : (uploadedCount === filesArray.length ? 'Succès' : 'Résultat upload'),
        `Total: ${filesArray.length}\nUploadés: ${uploadedCount}\nRenommés: ${renamedCount}\nIgnorés: ${skippedCount}\nErreurs: ${errorCount}${cancelUploadRef.current ? '\nStatut: interrompu par utilisateur' : ''}`,
        cancelUploadRef.current ? 'info' : (uploadedCount === filesArray.length ? 'success' : 'warning')
      );
    } catch (error: unknown) {
      Swal.fire('Erreur', error instanceof Error ? error.message : "Échec d'upload archives cotations", 'error');
    } finally {
      setUploading(false);
      setUploadCurrentFile('');
    }
  };

  const handleCreateCotationFolder = async () => {
    const folder = cotationFolder.trim().replace(/^\/+|\/+$/g, '');
    if (!folder) {
      Swal.fire('Info', 'Saisis un nom de dossier.', 'info');
      return;
    }
    setCreatingFolder(true);
    try {
      const placeholder = new File([''], '.keep', { type: 'text/plain' });
      const path = `${folder}/.keep`;
      const { error } = await supabase.storage.from('ArchiveCotation').upload(path, placeholder, { upsert: true });
      if (error) throw error;
      await fetchItems();
      Swal.fire('Succès', `Dossier "${folder}" créé.`, 'success');
    } catch (error: unknown) {
      Swal.fire('Erreur', error instanceof Error ? error.message : 'Impossible de créer le dossier', 'error');
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleUploadAoFolder = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    cancelUploadRef.current = false;
    setUploading(true);
    setUploadPercent(0);
    setUploadCurrentFile('');
    setUploadedNames([]);
    setUploadedTiles([]);
    setUploadIssues([]);
    try {
      const filesArray = Array.from(files);
      const seenBatch = new Set<string>();
      let uploadedCount = 0;
      let renamedCount = 0;
      let skippedCount = 0;
      let errorCount = 0;
      for (let i = 0; i < filesArray.length; i += 1) {
        if (cancelUploadRef.current) break;
        const file = filesArray[i];
        setUploadCurrentFile(file.webkitRelativePath || file.name);
        const rel = file.webkitRelativePath || file.name;
        const path = rel;
        const originalPath = path;
        if (seenBatch.has(originalPath)) {
          skippedCount += 1;
          const nameFromPath = originalPath.split('/').pop() || file.name;
          const folderFromPath = originalPath.split('/').slice(0, -1).join('/');
          setUploadIssues((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${i}-dup`,
              file,
              bucket: 'ArchiveAO',
              folderPrefix: folderFromPath,
              currentName: nameFromPath,
              error: 'Doublon détecté dans le lot (même chemin + même nom).',
            },
          ]);
          setUploadPercent(Math.round(((i + 1) / filesArray.length) * 100));
          continue;
        }
        seenBatch.add(originalPath);

        const pathParts = originalPath.split('/');
        const currentName = pathParts[pathParts.length - 1];
        const folderPath = pathParts.slice(0, -1).join('/');
        let finalPath = originalPath;
        let uploaded = false;
        for (let attempt = 0; attempt < 50; attempt += 1) {
          const { error: uploadError } = await supabase.storage.from('ArchiveAO').upload(finalPath, file, { upsert: false });
          if (!uploadError) {
            uploaded = true;
            if (attempt > 0) renamedCount += 1;
            uploadedCount += 1;
            break;
          }
          const msg = (uploadError.message || '').toLowerCase();
          const isConflict = msg.includes('already exists') || msg.includes('duplicate') || msg.includes('409');
          if (!isConflict) {
            errorCount += 1;
            const rawError = uploadError.message || "Erreur d'upload inconnue.";
            const suggestedName = isInvalidKeyError(rawError) ? normalizeStorageName(currentName) : undefined;
            setUploadIssues((prev) => [
              ...prev,
              {
                id: `${Date.now()}-${i}-err`,
                file,
                bucket: 'ArchiveAO',
                folderPrefix: folderPath,
                currentName: suggestedName || currentName,
                suggestedName,
                error: rawError,
              },
            ]);
            break;
          }
          const dotIndex = currentName.lastIndexOf('.');
          const base = dotIndex > 0 ? currentName.slice(0, dotIndex) : currentName;
          const ext = dotIndex > 0 ? currentName.slice(dotIndex) : '';
          const nextName = `${base} (${attempt + 1})${ext}`;
          finalPath = folderPath ? `${folderPath}/${nextName}` : nextName;
        }
        if (!uploaded) {
          skippedCount += 1;
          setUploadIssues((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${i}-conflict`,
              file,
              bucket: 'ArchiveAO',
              folderPrefix: folderPath,
              currentName,
              error: 'Conflit de nom persistant après plusieurs tentatives.',
            },
          ]);
        }
        setUploadedNames((prev) => [file.name, ...prev].slice(0, 8));
        const tileId = `${Date.now()}-${i}-${file.name}`;
        const x = 4 + (Math.random() * 82);
        const y = 10 + (Math.random() * 72);
        setUploadedTiles((prev) => [...prev.slice(-39), { id: tileId, name: file.name, x, y, settled: false }]);
        setTimeout(() => {
          setUploadedTiles((prev) => prev.map((tile) => (tile.id === tileId ? { ...tile, settled: true } : tile)));
        }, 40);
        setUploadPercent(Math.round(((i + 1) / filesArray.length) * 100));
      }
      await fetchItems();
      Swal.fire(
        cancelUploadRef.current ? 'Upload annulé' : (uploadedCount === filesArray.length ? 'Succès' : 'Résultat upload'),
        `Total: ${filesArray.length}\nUploadés: ${uploadedCount}\nRenommés: ${renamedCount}\nIgnorés: ${skippedCount}\nErreurs: ${errorCount}${cancelUploadRef.current ? '\nStatut: interrompu par utilisateur' : ''}`,
        cancelUploadRef.current ? 'info' : (uploadedCount === filesArray.length ? 'success' : 'warning')
      );
    } catch (error: unknown) {
      Swal.fire('Erreur', error instanceof Error ? error.message : "Échec d'upload archive AO", 'error');
    } finally {
      setUploading(false);
      setUploadCurrentFile('');
    }
  };

  const updateIssueName = (id: string, value: string) => {
    setUploadIssues((prev) => prev.map((issue) => (issue.id === id ? { ...issue, currentName: value, autoRenamed: false } : issue)));
  };

  const applyAutoRename = (id: string) => {
    setUploadIssues((prev) =>
      prev.map((issue) =>
        issue.id === id
          ? { ...issue, currentName: normalizeStorageName(issue.currentName || issue.file.name), autoRenamed: true }
          : issue
      )
    );
  };

  const previewIssueFile = (issue: UploadIssue) => {
    const objectUrl = URL.createObjectURL(issue.file);
    setPreviewModal({ url: getOfficePreviewUrl(objectUrl, extOf(issue.currentName || issue.file.name)), name: issue.currentName || issue.file.name });
  };

  const removeUploadIssue = (id: string) => {
    setUploadIssues((prev) => prev.filter((issue) => issue.id !== id));
  };

  const clearUploadIssues = () => {
    setUploadIssues([]);
  };

  const retryIssueUpload = async (issue: UploadIssue) => {
    const targetName = normalizeStorageName(issue.currentName || issue.file.name);
    if (!targetName) {
      Swal.fire('Info', 'Nom de fichier invalide.', 'info');
      return;
    }
    setRetryingIssueId(issue.id);
    try {
      const fullPath = issue.folderPrefix ? `${issue.folderPrefix}/${targetName}` : targetName;
      const { error } = await supabase.storage.from(issue.bucket).upload(fullPath, issue.file, { upsert: false });
      if (error) throw error;
      await fetchItems();
      setUploadIssues((prev) => prev.filter((it) => it.id !== issue.id));
      if (issue.autoRenamed) {
        await Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `${targetName} inséré`,
          showConfirmButton: false,
          timer: 1800,
          timerProgressBar: true,
        });
      } else {
        Swal.fire('Succès', `${targetName} inséré avec succès.`, 'success');
      }
    } catch (error: unknown) {
      Swal.fire('Erreur', error instanceof Error ? error.message : "Échec d'insertion", 'error');
    } finally {
      setRetryingIssueId(null);
    }
  };

  const handleDeleteArchivedFile = async (file: ArchiveFile) => {
    const result = await Swal.fire({
      title: 'Supprimer ce fichier ?',
      text: file.name,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
      confirmButtonColor: '#dc2626',
    });
    if (!result.isConfirmed) return;
    const { error } = await supabase.storage.from(bucket).remove([file.path]);
    if (error) {
      Swal.fire('Erreur', error.message || 'Suppression impossible', 'error');
      return;
    }
    await fetchItems();
    Swal.fire('Supprimé', `${file.name} retiré.`, 'success');
  };

  const renderAoNode = (node: AoTreeNode, depth = 0): JSX.Element => {
    const expanded = Boolean(expandedAoNodes[node.path]);
    const filesCountDeep = (n: AoTreeNode): number =>
      n.files.length + n.folders.reduce((acc, child) => acc + filesCountDeep(child), 0);
    const count = filesCountDeep(node);

    return (
      <div key={node.path} className={depth === 0 ? 'space-y-1 border border-slate-100 rounded' : 'space-y-1'}>
        <button
          type="button"
          onClick={() => {
            setExpandedAoNodes((prev) => ({ ...prev, [node.path]: !expanded }));
            setSelectedAoFolder(node.path);
          }}
          className={`w-full px-2 py-1.5 text-left text-[11px] inline-flex items-center gap-1 rounded ${
            depth === 0 ? 'border border-slate-200' : ''
          } ${
            selectedAoFolder === node.path
              ? 'bg-indigo-50 text-indigo-700'
              : 'bg-white text-slate-700 hover:bg-slate-50'
          }`}
          style={{ marginLeft: depth * 10 }}
          title={node.path}
        >
          {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          <FolderTree size={12} />
          <span className="truncate">{node.name}</span>
          <span className="ml-auto text-[10px] text-slate-500">{count}</span>
        </button>
        {expanded && (
          <div className={depth === 0 ? 'pb-1' : ''}>
            {node.folders.map((child) => renderAoNode(child, depth + 1))}
            {node.files.map((file) => {
              const { Icon, color } = getFileIconMeta(file.ext);
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => {
                    const { data } = supabase.storage.from(bucket).getPublicUrl(file.path);
                    const previewName = file.relative_path || file.name;
                    const previewUrl = getOfficePreviewUrl(data.publicUrl, file.ext);
                    setPreviewModal({ url: previewUrl, name: previewName });
                  }}
                  className="w-full px-2 py-1 text-left text-[10px] inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-800 hover:bg-slate-50 rounded"
                  style={{ marginLeft: (depth + 1) * 10 }}
                  title={file.name}
                >
                  <Icon size={11} className={color} />
                  <span className="truncate">{file.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  if (!canAccess) return <AccessDenied message="Vous n'avez pas accès aux archives." />;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-3">
      <div className="border border-slate-300 bg-slate-200/80 p-3 flex items-center justify-between">
        <h1 className="text-xl font-bold">{menuTitle}</h1>
        <div className="flex gap-2 items-center">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} className="w-72 pl-9 pr-3 py-1.5 text-xs border border-slate-300 bg-white rounded-md" placeholder="Recherche (nom, chemin, contenu, année, client)..." />
            {contentSearchLoading && (
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">scan...</span>
            )}
          </div>
          <button onClick={fetchItems} className="px-3 py-1.5 text-xs rounded-md text-white bg-slate-600 hover:bg-slate-500 inline-flex gap-2 items-center">
            <RefreshCw size={13} /> Actualiser
          </button>
        </div>
      </div>
      <div className="mt-2 border border-slate-200 bg-white p-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setArchiveTab('donnees')}
          className={`px-3 py-1.5 text-xs rounded border transition ${
            archiveTab === 'donnees'
              ? 'bg-slate-700 text-white border-slate-700'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          Données
        </button>
        <button
          type="button"
          onClick={() => setArchiveTab('upload')}
          className={`px-3 py-1.5 text-xs rounded border transition ${
            archiveTab === 'upload'
              ? 'bg-slate-700 text-white border-slate-700'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          Upload
        </button>
      </div>

      {!isUpload ? (
        <div className="mt-3 border border-slate-200 bg-white p-3">
          {loading ? (
            <div className="text-sm text-slate-500">Chargement...</div>
          ) : isCotation ? (
            <div className="space-y-3">
              {cotationByRoot.map(([year, yearFiles]) => {
                const expanded = expandedRoots[year] !== false;
                return (
                  <div key={year} className="border border-slate-200 rounded p-2">
                    <button
                      type="button"
                      onClick={() => setExpandedRoots((prev) => ({ ...prev, [year]: !expanded }))}
                      className={`mb-2 inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded border ${
                        expanded ? 'bg-slate-700 text-white border-slate-700' : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      {year} ({yearFiles.length})
                    </button>
                    {expanded && (
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2">
                        {yearFiles.map((file) => (
                          (() => {
                            const visual = extCardVisual(file.ext);
                            const Icon = visual.Icon;
                            const cotationCode = file.name.replace(/\.[^.]+$/, '');
                            return (
                              <div key={file.path} className="relative group">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const { data } = supabase.storage.from(bucket).getPublicUrl(file.path);
                                    const previewUrl = getOfficePreviewUrl(data.publicUrl, file.ext);
                                    setPreviewModal({ url: previewUrl, name: file.name });
                                  }}
                                  className={`h-[108px] w-full rounded-lg border shadow-sm hover:shadow-md transition-all duration-200 p-2.5 flex flex-col items-center justify-between hover:scale-[1.04] hover:bg-red-200 hover:border-red-300 ${visual.tile}`}
                                >
                                  <span className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-colors duration-200 group-hover:text-white/90 ${visual.watermark}`}>
                                    <Icon size={66} strokeWidth={1.2} />
                                  </span>
                                  <span className="text-[9px] font-semibold uppercase tracking-wide text-black">{file.ext || 'FILE'}</span>
                                  <span className="text-[9px] leading-tight text-center truncate w-full text-black">
                                    {cotationCode}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); handleDeleteArchivedFile(file); }}
                                  className="absolute top-1 right-1 p-1 rounded bg-red-600 border border-red-700 text-white opacity-0 group-hover:opacity-100 transition"
                                  title="Retirer ce fichier"
                                >
                                  <Trash2 size={12} />
                                </button>
                                <div className="pointer-events-none absolute z-20 -top-1 left-1/2 -translate-x-1/2 -translate-y-full opacity-0 group-hover:opacity-100 transition bg-slate-900 text-white text-[10px] px-2 py-1 rounded whitespace-nowrap">
                                  {file.name}
                                </div>
                              </div>
                            );
                          })()
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[20%_80%] gap-3 min-h-[420px]">
              <div className="border border-slate-200 rounded bg-white p-2 overflow-y-auto">
                <div className="text-[11px] font-semibold text-slate-700 mb-2">Arborescence clients</div>
                <div className="space-y-1.5">
                  {aoTreeRoots.map((root) => renderAoNode(root))}
                </div>
              </div>
              <div className="border border-slate-200 rounded bg-white p-2">
                <div className="text-[11px] font-semibold text-slate-700 mb-2 truncate">
                  Contenu: {selectedAoFolder || 'Aucun dossier sélectionné'}
                </div>
                {aoFilesForSelectedFolder.length === 0 ? (
                  <div className="h-full min-h-[260px] flex items-center justify-center text-xs text-slate-500">
                    Sélectionne un dossier dans l'arborescence.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedAoNode && selectedAoNode.folders.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold text-slate-600 mb-1">Sous-dossiers</div>
                        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">
                          {selectedAoNode.folders.map((folder) => (
                            <button
                              key={folder.path}
                              type="button"
                              onClick={() => setSelectedAoFolder(folder.path)}
                              className={`rounded-lg border px-2 py-2 text-left text-[10px] transition ${
                                selectedAoFolder === folder.path
                                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                              title={folder.path}
                            >
                              <div className="inline-flex items-center gap-1">
                                <FolderTree size={12} />
                                <span className="truncate">{folder.name}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div>
                      <div className="text-[11px] font-semibold text-slate-600 mb-1">Fichiers</div>
                      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">
                    {aoFilesForSelectedFolder.map((file) => (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => {
                          const { data } = supabase.storage.from(bucket).getPublicUrl(file.path);
                          const previewName = file.relative_path || file.name;
                          const previewUrl = getOfficePreviewUrl(data.publicUrl, file.ext);
                          setPreviewModal({ url: previewUrl, name: previewName });
                        }}
                        className={`text-left rounded-lg border p-2 text-[10px] hover:shadow-sm hover:-translate-y-0.5 transition ${extColorClasses(file.ext)}`}
                        title={file.relative_path || file.name}
                      >
                        <div className="font-semibold mb-0.5 flex items-center gap-1.5">
                          {(() => {
                            const { Icon, color } = getFileIconMeta(file.ext);
                            return <Icon size={13} className={color} />;
                          })()}
                          <span className="uppercase tracking-wide text-[9px] opacity-80">{file.ext || 'FILE'}</span>
                        </div>
                        <div className="truncate">{file.name}</div>
                      </button>
                    ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 border border-slate-200 bg-white">
          {isCotation ? (
            <div className="space-y-3">
              <div className="flex gap-2 items-center">
                <select
                  value={cotationFolder}
                  onChange={(e) => setCotationFolder(e.target.value)}
                  className="w-72 px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="">Choisir un dossier existant...</option>
                  {cotationFolders.map((folder) => (
                    <option key={folder} value={folder}>
                      {folder}
                    </option>
                  ))}
                </select>
                <input
                  value={cotationFolder}
                  onChange={(e) => setCotationFolder(e.target.value)}
                  placeholder="Dossier ArchiveCotation (ex: 2026/Client_X ou AO_IMPORT)"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
                <button
                  onClick={handleCreateCotationFolder}
                  disabled={creatingFolder}
                  className="px-3 py-2 text-xs rounded-md bg-slate-700 text-white hover:bg-slate-600 disabled:opacity-60"
                >
                  {creatingFolder ? 'Création...' : 'Créer dossier'}
                </button>
              </div>
              <label
                className={`w-full min-h-[280px] border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-slate-50 ${
                  uploading ? 'opacity-50 pointer-events-none select-none' : ''
                }`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (uploading) return;
                  handleUploadCotation(e.dataTransfer.files);
                }}
              >
                <Upload size={24} className="text-slate-600" />
                <p className="text-sm font-semibold">Drag & drop des fichiers cotation</p>
                <p className="text-xs text-slate-500">Upload direct bucket ArchiveCotation (nom visible conservé)</p>
                <input type="file" multiple className="hidden" onChange={(e) => handleUploadCotation(e.target.files)} disabled={uploading} />
                <span className="px-3 py-1.5 text-xs rounded-md bg-indigo-600 text-white inline-flex items-center gap-2"><Plus size={12} /> Sélectionner des fichiers</span>
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <label className={`w-full min-h-[280px] border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-slate-50 ${
                uploading ? 'opacity-50 pointer-events-none select-none' : ''
              }`}>
                <FolderTree size={24} className="text-slate-600" />
                <p className="text-sm font-semibold">Upload dossier AO complet</p>
                <p className="text-xs text-slate-500">Conserve l'arborescence vers le bucket ArchiveAO</p>
                <input ref={aoFolderInputRef} type="file" multiple className="hidden" onChange={(e) => handleUploadAoFolder(e.target.files)} disabled={uploading} />
                <span className="px-3 py-1.5 text-xs rounded-md bg-indigo-600 text-white inline-flex items-center gap-2"><Plus size={12} /> Sélectionner un dossier</span>
              </label>
              <div
                className="w-full min-h-[120px] border border-slate-200 rounded-lg p-4 bg-slate-50"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (uploading) return;
                  handleUploadAoFolder(e.dataTransfer.files);
                }}
              >
                <div className="text-sm font-semibold mb-1">Drag & drop dossier/fichiers</div>
                <div className="text-xs text-slate-500">Dépose un dossier ici. Les chemins relatifs seront conservés si disponibles.</div>
              </div>
            </div>
          )}
          {uploading && (
            <div className="mt-3 border border-slate-200 rounded p-3 bg-slate-50 space-y-2">
              <div className="text-xs text-slate-700 inline-flex items-center gap-2">
                <FileText size={14} /> Upload en cours: {uploadPercent}%
                <button
                  type="button"
                  onClick={() => { cancelUploadRef.current = true; }}
                  className="ml-2 px-2 py-0.5 rounded border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                >
                  Annuler
                </button>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded overflow-hidden">
                <div className="h-full bg-indigo-600 transition-all duration-200" style={{ width: `${uploadPercent}%` }} />
              </div>
              {uploadCurrentFile && (
                <div className="text-xs text-slate-600">
                  Fichier en cours: <span className="font-semibold">{uploadCurrentFile}</span>
                </div>
              )}
              {uploadedNames.length > 0 && (
                <div className="text-xs text-slate-600">
                  Derniers uploadés: {uploadedNames.join(', ')}
                </div>
              )}
              <div className="relative h-36 rounded border border-slate-200 bg-white overflow-hidden">
                {uploadedTiles.map((tile) => (
                  <div
                    key={tile.id}
                    className="absolute px-2 py-1 text-[10px] rounded-md border border-indigo-100 bg-indigo-50 text-indigo-700 shadow-sm max-w-[190px] truncate transition-all duration-700 ease-out"
                    style={{
                      left: `${tile.x}%`,
                      top: tile.settled ? `${tile.y}%` : '-24%',
                      transform: 'translateX(-50%)',
                    }}
                    title={tile.name}
                  >
                    {tile.name}
                  </div>
                ))}
              </div>
            </div>
          )}
          {uploadIssues.length > 0 && (
            <div className="mt-3 border border-rose-200 rounded p-3 bg-rose-50/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-rose-700">
                  Fichiers en erreur ({uploadIssues.length})
                </div>
                <button
                  type="button"
                  onClick={clearUploadIssues}
                  className="px-2 py-1 text-xs rounded border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                >
                  Tout supprimer
                </button>
              </div>
              <div className="space-y-2 max-h-64 overflow-auto pr-1">
                {uploadIssues.map((issue) => (
                  <div key={issue.id} className="border border-rose-100 bg-white rounded p-2 space-y-1.5">
                    <div className="text-[11px] text-slate-700">
                      <span className="font-semibold">Erreur:</span> {issue.error}
                    </div>
                    <input
                      value={issue.currentName}
                      onChange={(e) => updateIssueName(issue.id, e.target.value)}
                      className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                      placeholder="Renommer le fichier"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => previewIssueFile(issue)}
                        className="px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50"
                      >
                        Visualiser
                      </button>
                      {isInvalidKeyError(issue.error) && (
                        <button
                          type="button"
                          onClick={() => applyAutoRename(issue.id)}
                          className="px-2 py-1 text-xs rounded border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                        >
                          Renommer auto
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => retryIssueUpload(issue)}
                        disabled={retryingIssueId === issue.id}
                        className="px-2 py-1 text-xs rounded border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 disabled:opacity-60 inline-flex items-center gap-1.5"
                      >
                        {retryingIssueId === issue.id ? (
                          <>
                            <Loader2 size={12} className="animate-spin" />
                            Insertion...
                          </>
                        ) : (
                          'Insérer'
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeUploadIssue(issue.id)}
                        className="px-2 py-1 text-xs rounded border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {previewModal && (
        <div className="fixed inset-0 z-[90] bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-6xl h-[88vh] bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-semibold truncate">{previewModal.name}</div>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50"
              >
                Fermer
              </button>
            </div>
            <iframe src={previewModal.url} className="w-full flex-1 bg-white" title={previewModal.name} />
          </div>
        </div>
      )}
    </div>
  );
}
