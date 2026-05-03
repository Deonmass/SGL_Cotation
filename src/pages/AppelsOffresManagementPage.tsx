import { useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Search, Pencil, Trash2, X } from 'lucide-react';
import Swal from 'sweetalert2';
import { supabase } from '../services/supabase';
import { usePermission } from '../hooks/usePermission';
import { useAuth } from '../contexts/AuthContext';
import AccessDenied from '../components/AccessDenied';
import AnimatedEmptyState from '../components/AnimatedEmptyState';

type AppelOffre = {
  id?: number | string;
  numero: string;
  ref: string;
  title: string;
  partner_title: string;
  reception_date: string;
  limit_date: string;
  status: string;
  amount: number;
  comment: string;
  created_by?: string | null;
  created_at?: string;
};

const EMPTY_FORM: AppelOffre = {
  numero: '',
  ref: '',
  title: '',
  partner_title: '',
  reception_date: '',
  limit_date: '',
  status: '1',
  amount: 0,
  comment: '',
};

const STATUS_LABELS: Record<string, string> = {
  '0': 'Perdu',
  '1': 'En cours',
  '2': 'Envoye',
  '3': 'Cloture',
  '4': 'Gagne',
};

const TABLE_CANDIDATES = ['call_offers', 'appels_offres'];

interface Props {
  menuTitle?: string;
}

export default function AppelsOffresManagementPage({ menuTitle = "Appels d'offres" }: Props) {
  const { canView, canCreate, canEdit, canDelete } = usePermission();
  const { agent } = useAuth();
  const canCreateRow = canCreate('ao-appels-offres') || canCreate('paramettre');
  const canEditRow = canEdit('ao-appels-offres') || canEdit('paramettre');
  const canDeleteRow = canDelete('ao-appels-offres') || canDelete('paramettre');
  const [rows, setRows] = useState<AppelOffre[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTable, setActiveTable] = useState<string>(TABLE_CANDIDATES[0]);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingRow, setEditingRow] = useState<AppelOffre | null>(null);
  const [form, setForm] = useState<AppelOffre>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchRows = async () => {
    setLoading(true);
    try {
      let lastError: string | null = null;
      for (const table of TABLE_CANDIDATES) {
        const { data, error } = await supabase
          .from(table)
          .select('id, numero, ref, title, partner_title, reception_date, limit_date, status, amount, comment, created_by, created_at')
          .order('created_at', { ascending: false });
        if (!error) {
          setActiveTable(table);
          setRows((data || []) as AppelOffre[]);
          setLoading(false);
          return;
        }
        lastError = error.message || 'Erreur de chargement';
      }
      throw new Error(lastError || 'Aucune table AO disponible');
    } catch (error: any) {
      setRows([]);
      Swal.fire('Erreur', error?.message || 'Impossible de charger les appels d\'offres', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
  }, []);

  const filteredRows = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return rows;
    return rows.filter((row) =>
      [row.numero, row.ref, row.title, row.partner_title]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    );
  }, [rows, search]);

  const openCreateModal = () => {
    setEditingRow(null);
    setForm(EMPTY_FORM);
    setModalMode('create');
  };

  const openEditModal = (row: AppelOffre) => {
    setEditingRow(row);
    setForm({
      ...EMPTY_FORM,
      ...row,
      amount: Number(row.amount || 0),
      reception_date: row.reception_date ? String(row.reception_date).slice(0, 10) : '',
      limit_date: row.limit_date ? String(row.limit_date).slice(0, 10) : '',
    });
    setModalMode('edit');
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingRow(null);
    setForm(EMPTY_FORM);
  };

  const saveRow = async () => {
    if (!form.numero || !form.ref || !form.title || !form.partner_title) {
      Swal.fire('Info', 'Numero, reference, titre et client sont requis.', 'info');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        numero: form.numero,
        ref: form.ref,
        title: form.title,
        partner_title: form.partner_title,
        reception_date: form.reception_date || null,
        limit_date: form.limit_date || null,
        status: form.status || '1',
        amount: Number(form.amount || 0),
        comment: form.comment || null,
        created_by: agent?.email || null,
      };

      if (modalMode === 'edit' && editingRow?.id !== undefined) {
        const { error } = await supabase.from(activeTable).update(payload).eq('id', editingRow.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from(activeTable).insert(payload);
        if (error) throw error;
      }
      closeModal();
      await fetchRows();
      Swal.fire('Succes', 'Donnees enregistrees.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Echec de sauvegarde', 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteRow = async (row: AppelOffre) => {
    if (!canDeleteRow) return;
    const confirmation = await Swal.fire({
      title: 'Supprimer ?',
      text: `Supprimer l'appel d'offre ${row.numero || row.ref || ''} ?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
    });
    if (!confirmation.isConfirmed) return;

    try {
      const { error } = await supabase.from(activeTable).delete().eq('id', row.id);
      if (error) throw error;
      await fetchRows();
      Swal.fire('Succes', 'Suppression effectuee.', 'success');
    } catch (error: any) {
      Swal.fire('Erreur', error?.message || 'Echec de suppression', 'error');
    }
  };

  if (!canView('ao-appels-offres') && !canView('paramettre')) {
    return <AccessDenied message="Vous n'avez pas acces aux appels d'offres." />;
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-gray-200 p-2">
        <h1 className="text-2xl font-bold text-gray-900">{menuTitle}</h1>
      </div>

      <div className="bg-gray-200 flex justify-between items-center gap-2 pr-2 pl-2 pt-2 pb-2 border-b border-gray-300">
        <div className="text-sm text-gray-700">
          Table source: <span className="font-semibold">{activeTable}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="w-72 pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <button
            onClick={fetchRows}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-gray-500 to-gray-600"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Actualiser
          </button>
          {canCreateRow && (
            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-red-500 to-pink-500"
            >
              <Plus size={16} />
              Nouveau
            </button>
          )}
        </div>
      </div>

      <div className="p-3">
        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-100 text-gray-700">
              <tr>
                <th className="px-3 py-2 text-left">N°</th>
                <th className="px-3 py-2 text-left">Numero AO</th>
                <th className="px-3 py-2 text-left">Reference</th>
                <th className="px-3 py-2 text-left">Titre</th>
                <th className="px-3 py-2 text-left">Client</th>
                <th className="px-3 py-2 text-left">Reception</th>
                <th className="px-3 py-2 text-left">Limite</th>
                <th className="px-3 py-2 text-left">Statut</th>
                <th className="px-3 py-2 text-left">Montant</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-3 py-10 text-center text-gray-500">
                    Chargement...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-3 py-2">
                    <AnimatedEmptyState compact />
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, index) => (
                  <tr key={String(row.id ?? index)} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="px-3 py-2">{index + 1}</td>
                    <td className="px-3 py-2">{row.numero || '-'}</td>
                    <td className="px-3 py-2">{row.ref || '-'}</td>
                    <td className="px-3 py-2">{row.title || '-'}</td>
                    <td className="px-3 py-2">{row.partner_title || '-'}</td>
                    <td className="px-3 py-2">{row.reception_date ? String(row.reception_date).slice(0, 10) : '-'}</td>
                    <td className="px-3 py-2">{row.limit_date ? String(row.limit_date).slice(0, 10) : '-'}</td>
                    <td className="px-3 py-2">
                      <span className="px-2 py-1 rounded-full bg-blue-50 text-blue-700 text-xs">
                        {STATUS_LABELS[row.status || '1'] || row.status || 'En cours'}
                      </span>
                    </td>
                    <td className="px-3 py-2">{Number(row.amount || 0).toLocaleString('fr-FR')}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-2">
                        {canEditRow && (
                          <button onClick={() => openEditModal(row)} className="p-1.5 rounded bg-blue-50 text-blue-700">
                            <Pencil size={14} />
                          </button>
                        )}
                        {canDeleteRow && (
                          <button onClick={() => deleteRow(row)} className="p-1.5 rounded bg-red-50 text-red-700">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-white rounded-xl">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">
                {modalMode === 'create' ? 'Nouveau appel d\'offre' : 'Modifier appel d\'offre'}
              </h2>
              <button onClick={closeModal} className="p-1 rounded hover:bg-gray-100">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              <input className="border rounded px-3 py-2" placeholder="Numero *" value={form.numero} onChange={(e) => setForm((prev) => ({ ...prev, numero: e.target.value }))} />
              <input className="border rounded px-3 py-2" placeholder="Reference *" value={form.ref} onChange={(e) => setForm((prev) => ({ ...prev, ref: e.target.value }))} />
              <input className="border rounded px-3 py-2" placeholder="Client *" value={form.partner_title} onChange={(e) => setForm((prev) => ({ ...prev, partner_title: e.target.value }))} />
              <input className="border rounded px-3 py-2 md:col-span-2" placeholder="Titre *" value={form.title} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} />
              <input type="number" className="border rounded px-3 py-2" placeholder="Montant" value={form.amount} onChange={(e) => setForm((prev) => ({ ...prev, amount: Number(e.target.value || 0) }))} />
              <input type="date" className="border rounded px-3 py-2" value={form.reception_date || ''} onChange={(e) => setForm((prev) => ({ ...prev, reception_date: e.target.value }))} />
              <input type="date" className="border rounded px-3 py-2" value={form.limit_date || ''} onChange={(e) => setForm((prev) => ({ ...prev, limit_date: e.target.value }))} />
              <select className="border rounded px-3 py-2" value={form.status || '1'} onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}>
                <option value="1">En cours</option>
                <option value="2">Envoye</option>
                <option value="3">Cloture</option>
                <option value="4">Gagne</option>
                <option value="0">Perdu</option>
              </select>
              <textarea className="border rounded px-3 py-2 md:col-span-3" rows={3} placeholder="Commentaire" value={form.comment || ''} onChange={(e) => setForm((prev) => ({ ...prev, comment: e.target.value }))} />
            </div>
            <div className="px-4 py-3 border-t border-gray-200 flex justify-end gap-2">
              <button onClick={closeModal} className="px-4 py-2 border rounded-lg text-sm">Annuler</button>
              <button onClick={saveRow} disabled={saving} className="px-4 py-2 rounded-lg text-sm text-white bg-gradient-to-r from-red-500 to-pink-500">
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
