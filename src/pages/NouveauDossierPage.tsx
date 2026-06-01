import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Briefcase, Plane, Ship, Truck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { supabase } from '../services/supabase';

export type ServiceRow = {
  id: number;
  code: string;
  name: string;
};

type Props = {
  onOpenOuverture: (service: ServiceRow) => void;
};

const SERVICE_CARD_STYLES = [
  {
    bar: 'bg-gradient-to-b from-fuchsia-600 to-rose-500',
    hover: 'bg-gradient-to-r from-fuchsia-600 via-pink-500 to-rose-500',
    icon: 'text-fuchsia-600 group-hover:text-white',
  },
  {
    bar: 'bg-gradient-to-b from-emerald-600 to-cyan-500',
    hover: 'bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500',
    icon: 'text-emerald-600 group-hover:text-white',
  },
  {
    bar: 'bg-gradient-to-b from-indigo-600 to-purple-500',
    hover: 'bg-gradient-to-r from-indigo-600 via-violet-500 to-purple-500',
    icon: 'text-indigo-600 group-hover:text-white',
  },
  {
    bar: 'bg-gradient-to-b from-sky-600 to-blue-600',
    hover: 'bg-gradient-to-r from-sky-600 via-cyan-500 to-blue-600',
    icon: 'text-sky-600 group-hover:text-white',
  },
  {
    bar: 'bg-gradient-to-b from-amber-600 to-red-500',
    hover: 'bg-gradient-to-r from-amber-600 via-orange-500 to-red-500',
    icon: 'text-amber-600 group-hover:text-white',
  },
  {
    bar: 'bg-gradient-to-b from-slate-700 to-zinc-600',
    hover: 'bg-gradient-to-r from-slate-700 via-gray-600 to-zinc-600',
    icon: 'text-slate-600 group-hover:text-white',
  },
  {
    bar: 'bg-gradient-to-b from-blue-600 to-violet-500',
    hover: 'bg-gradient-to-r from-blue-600 via-indigo-500 to-violet-500',
    icon: 'text-blue-600 group-hover:text-white',
  },
  {
    bar: 'bg-gradient-to-b from-amber-500 to-orange-500',
    hover: 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500',
    icon: 'text-amber-500 group-hover:text-white',
  },
  {
    bar: 'bg-gradient-to-b from-rose-500 to-red-500',
    hover: 'bg-gradient-to-r from-rose-500 via-pink-500 to-red-500',
    icon: 'text-rose-500 group-hover:text-white',
  },
];

const SKELETON_COUNT = 9;

const normalizeKey = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const serviceIcon = (name: string): LucideIcon => {
  const key = normalizeKey(name);
  if (key.includes('air') || key.includes('aer')) return Plane;
  if (key.includes('ocean') || key.includes('marit') || key.includes('ofr')) return Ship;
  if (key.includes('route') || key.includes('domestic') || key.includes('dom')) return Truck;
  return Briefcase;
};

function ServiceCardSkeleton() {
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="absolute bottom-0 left-0 top-0 w-1 animate-pulse bg-slate-200" />
      <div className="animate-pulse p-4 pl-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-slate-200" />
            <div className="space-y-2 pt-1">
              <div className="h-4 w-28 rounded bg-slate-200" />
              <div className="h-3 w-16 rounded bg-slate-100" />
            </div>
          </div>
          <div className="h-7 w-12 rounded bg-slate-200" />
        </div>
        <div className="mt-4 h-4 w-16 rounded bg-slate-200" />
      </div>
    </div>
  );
}

function ServicePickerCard({
  service,
  style,
  onSelect,
}: {
  service: ServiceRow;
  style: (typeof SERVICE_CARD_STYLES)[number];
  onSelect: () => void;
}) {
  const Icon = serviceIcon(service.name);
  const code = service.code || '—';

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition-all duration-300 hover:scale-[1.02] hover:border-transparent hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
    >
      <span
        className={`absolute bottom-0 left-0 top-0 z-10 w-1 transition-all duration-300 group-hover:w-1.5 ${style.bar}`}
        aria-hidden
      />
      <span
        className={`absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 ${style.hover}`}
        aria-hidden
      />
      <div className="relative z-20 p-4 pl-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex shrink-0 rounded-lg bg-slate-100 p-2.5 transition-colors duration-300 group-hover:bg-white/20">
              <Icon size={24} strokeWidth={1.75} className={`transition-colors duration-300 ${style.icon}`} />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-semibold text-slate-900 transition-colors duration-300 group-hover:text-white line-clamp-2">
                {service.name}
              </p>
            </div>
          </div>
          <div className="shrink-0 text-right leading-tight">
            <p className="text-xl font-bold text-slate-800 transition-colors duration-300 group-hover:text-white">{code}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-end">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 transition-colors duration-300 group-hover:text-white">
            Ouvrir
            <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </button>
  );
}

export default function NouveauDossierPage({ onOpenOuverture }: Props) {
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      const { data, error: loadError } = await supabase
        .from('services')
        .select('id, code, name')
        .order('name', { ascending: true });
      if (cancelled) return;
      if (loadError) {
        setError(loadError.message);
        setServices([]);
      } else {
        setServices(
          ((data || []) as Array<Record<string, unknown>>)
            .map((row) => ({
              id: Number(row.id || 0),
              code: String(row.code || '').trim(),
              name: String(row.name || '').trim(),
            }))
            .filter((row) => row.id > 0 && row.name)
        );
      }
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const sortedServices = useMemo(
    () => [...services].sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [services]
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-100 px-2 py-2 md:px-3 md:py-3">
      <div className="w-full space-y-3">
        <h1 className="text-left text-2xl font-semibold text-slate-900">Choisissez un service</h1>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: SKELETON_COUNT }).map((_, index) => (
              <ServiceCardSkeleton key={`service-skeleton-${index}`} />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
            Impossible de charger les services : {error}
          </div>
        ) : sortedServices.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-16 text-center text-sm text-slate-500">
            Aucun service configuré.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {sortedServices.map((service, index) => (
              <ServicePickerCard
                key={service.id}
                service={service}
                style={SERVICE_CARD_STYLES[index % SERVICE_CARD_STYLES.length]}
                onSelect={() => onOpenOuverture(service)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
