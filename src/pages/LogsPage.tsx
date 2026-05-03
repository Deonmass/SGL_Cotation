import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { supabase } from '../services/supabase';
import { usePermission } from '../hooks/usePermission';
import AccessDenied from '../components/AccessDenied';
import AnimatedEmptyState from '../components/AnimatedEmptyState';

interface LogsPageProps {
  menuTitle?: string;
}

interface UiLog {
  id: string;
  timestamp: string;
  nom: string;
  email: string;
  modification: string;
  explication: string;
  source: string;
}

const formatDateTime = (value: string) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

function LogsPage({ menuTitle = 'LOGs' }: LogsPageProps) {
  const { canView } = usePermission();
  const [logs, setLogs] = useState<UiLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [emailFilter, setEmailFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const canAccess = canView('logs');

  const loadLogs = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    try {
      const { data } = await supabase
        .from('AGENTS')
        .select('ID, Nom, email, Role, REGION, Derniere_connexion, statut')
        .order('Derniere_connexion', { ascending: false });

      const parsed: UiLog[] = (data || [])
        .filter((row: any) => row.Derniere_connexion)
        .map((row: any) => ({
          id: `agent-${row.ID}-${row.Derniere_connexion}`,
          timestamp: row.Derniere_connexion,
          nom: row.Nom || 'Utilisateur',
          email: row.email || 'N/A',
          modification: 'Connexion',
          explication: `Dernière connexion enregistrée. Rôle: ${row.Role || 'N/A'}, Région: ${row.REGION || 'N/A'}, Statut: ${row.statut || 'N/A'}.`,
          source: 'USER',
        }));
      setLogs(parsed);
    } finally {
      setLoading(false);
    }
  }, [canAccess]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const emailOptions = useMemo(
    () => Array.from(new Set(logs.map((log) => log.email).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [logs]
  );

  const filteredLogs = useMemo(() => {
    const text = search.trim().toLowerCase();
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00`) : null;
    const to = dateTo ? new Date(`${dateTo}T23:59:59`) : null;

    return logs
      .filter((log) => {
        if (emailFilter && log.email !== emailFilter) return false;
        if (text) {
          const haystack = `${log.nom} ${log.email} ${log.modification} ${log.explication}`.toLowerCase();
          if (!haystack.includes(text)) return false;
        }
        const ts = new Date(log.timestamp);
        if (from && ts < from) return false;
        if (to && ts > to) return false;
        return true;
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [logs, search, emailFilter, dateFrom, dateTo]);

  if (!canAccess) {
    return <AccessDenied message="Vous n'avez pas accès aux LOGs." />;
  }

  const getModificationBadgeClass = (modification: string) => {
    const text = (modification || '').toLowerCase();
    if (text.includes('validation')) return 'bg-emerald-100 text-emerald-700 border border-emerald-200';
    if (text.includes('rejet')) return 'bg-red-100 text-red-700 border border-red-200';
    if (text.includes('paiement')) return 'bg-blue-100 text-blue-700 border border-blue-200';
    if (text.includes('suppression')) return 'bg-rose-100 text-rose-700 border border-rose-200';
    if (text.includes('annulation')) return 'bg-amber-100 text-amber-700 border border-amber-200';
    if (text.includes('edition')) return 'bg-violet-100 text-violet-700 border border-violet-200';
    return 'bg-gray-100 text-gray-700 border border-gray-200';
  };

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-gray-200 p-3 border-b">
        <h1 className="text-2xl font-bold text-gray-900">{menuTitle}</h1>
      </div>

      <div className="bg-gray-100 border-b px-3 pt-2">
        <div className="px-1 pb-2 pt-1 text-xs font-semibold text-gray-600">JOURNAL UTILISATEURS</div>
      </div>

      <div className="p-3 border-b bg-white">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="relative md:col-span-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer par facture, utilisateur, action, texte..."
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <select value={emailFilter} onChange={(e) => setEmailFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
            <option value="">Tous les emails</option>
            {emailOptions.map((email) => (
              <option key={email} value={email}>{email}</option>
            ))}
          </select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          <div className="flex items-center gap-2">
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-full" />
            <button
              onClick={() => {
                setSearch('');
                setEmailFilter('');
                setDateFrom('');
                setDateTo('');
              }}
              className="inline-flex items-center justify-center p-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              title="Réinitialiser les filtres"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>
      </div>

      <div className="p-3">
        {loading ? (
          <div className="text-sm text-gray-500 py-8 text-center">Chargement des logs...</div>
        ) : filteredLogs.length === 0 ? (
          <AnimatedEmptyState
            title="Aucune donnée trouvée"
            message="Ajustez les filtres ou revenez après une nouvelle activité."
          />
        ) : (
          <div className="overflow-auto border rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-gray-100">
                <tr>
                  <th className="text-left px-3 py-2">Date et heure</th>
                  <th className="text-left px-3 py-2">Source</th>
                  <th className="text-left px-3 py-2">Nom</th>
                  <th className="text-left px-3 py-2">Email</th>
                  <th className="text-left px-3 py-2">Modification</th>
                  <th className="text-left px-3 py-2">Explication</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="border-t hover:bg-blue-50/40 hover:scale-[1.004] transition-transform duration-150 origin-center">
                    <td className="px-3 py-2 whitespace-nowrap">{formatDateTime(log.timestamp)}</td>
                    <td className="px-3 py-2">{log.source}</td>
                    <td className="px-3 py-2">{log.nom}</td>
                    <td className="px-3 py-2">{log.email}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex px-2 py-0.5 rounded-full font-semibold ${getModificationBadgeClass(log.modification)}`}>
                        {log.modification}
                      </span>
                    </td>
                    <td className="px-3 py-2">{log.explication}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default LogsPage;
