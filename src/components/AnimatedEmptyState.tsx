interface AnimatedEmptyStateProps {
  title?: string;
  message?: string;
  compact?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

export default function AnimatedEmptyState({
  title = 'Aucune donnée',
  message = 'Aucune donnee disponible pour cette section ou pour les filtres en cours.',
  compact = false,
  actionLabel,
  onAction,
}: AnimatedEmptyStateProps) {
  return (
    <div className={compact ? 'py-6' : 'py-10'}>
      <div className={`mx-auto ${compact ? 'max-w-3xl p-2' : 'max-w-4xl p-3'}`}>
        <div className={`mx-auto rounded-md bg-transparent text-center ${compact ? 'p-5' : 'p-8'}`}>
          <div className={`mx-auto mb-4 flex items-center justify-center rounded-full bg-slate-100/70 ${compact ? 'h-28 w-28' : 'h-36 w-36'}`}>
            <svg
              viewBox="0 0 240 180"
              className={`${compact ? 'h-24 w-24' : 'h-32 w-32'} animate-[floatY_3.2s_ease-in-out_infinite]`}
              xmlns="http://www.w3.org/2000/svg"
            >
              <g fill="none" fillRule="evenodd">
                <ellipse cx="120" cy="152" rx="62" ry="12" fill="#E2E8F0" />
                <circle cx="120" cy="78" r="26" fill="#3B82F6" />
                <rect x="108" y="104" width="24" height="40" rx="10" fill="#1E3A8A" />
                <rect x="92" y="108" width="12" height="36" rx="6" fill="#3B82F6" />
                <rect x="136" y="108" width="12" height="36" rx="6" fill="#3B82F6" />
                <rect x="108" y="142" width="10" height="28" rx="5" fill="#2563EB" />
                <rect x="122" y="142" width="10" height="28" rx="5" fill="#2563EB" />
                <path d="M68 62l38 10-6 18-38-10z" fill="#CBD5E1" />
                <circle cx="108" cy="73" r="5" fill="#94A3B8" />
              </g>
            </svg>
          </div>
          <h3 className={`${compact ? 'text-sm' : 'text-base'} font-semibold text-slate-700`}>{title}</h3>
          <p className={`mx-auto mt-2 text-slate-500 ${compact ? 'max-w-xl text-xs' : 'max-w-2xl text-sm'}`}>{message}</p>
          {onAction && actionLabel ? (
            <button onClick={onAction} className="mt-5 rounded-md bg-slate-700 px-6 py-2 text-sm font-semibold text-white hover:bg-slate-800">
              {actionLabel}
            </button>
          ) : null}
        </div>
      </div>
      <style>{`@keyframes floatY {0%, 100% { transform: translateY(0px);}50% { transform: translateY(-8px);}}`}</style>
    </div>
  );
}
