import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function dossierTabBarClass(className?: string) {
  return ['flex shrink-0 flex-wrap items-end gap-0 border-b border-slate-200 bg-white', className]
    .filter(Boolean)
    .join(' ');
}

export function dossierTabButtonClass(active: boolean, size: 'sm' | 'md' = 'sm') {
  const text = size === 'md' ? 'text-sm' : 'text-[11px]';
  const pad = size === 'md' ? 'px-4 py-2' : 'px-3 py-2';
  const activeCls =
    'relative -mb-px rounded-t-lg rounded-b-none border border-b-0 border-slate-200 bg-[#f8fafc] font-bold text-red-900 shadow-none';
  const inactiveCls =
    'relative -mb-px rounded-t-lg rounded-b-none border-b border-slate-200 bg-white font-medium text-black hover:bg-slate-50';
  return `shrink-0 ${pad} ${text} transition-colors duration-200 ${active ? activeCls : inactiveCls}`;
}

type DossierTabButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  active: boolean;
  size?: 'sm' | 'md';
};

export function DossierTabBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={dossierTabBarClass(className)}>{children}</div>;
}

export function DossierTabButton({ active, size = 'sm', className = '', children, type = 'button', ...rest }: DossierTabButtonProps) {
  return (
    <button type={type} className={`${dossierTabButtonClass(active, size)} ${className}`.trim()} {...rest}>
      {children}
    </button>
  );
}
