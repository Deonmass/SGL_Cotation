import type { ReactNode } from 'react';

interface TemplateColumnHeaderProps {
  icon: ReactNode;
  title: string;
}

export default function TemplateColumnHeader({ icon, title }: TemplateColumnHeaderProps) {
  return (
    <h2 className="bg-gradient-to-r from-slate-900 via-slate-700 to-slate-300 px-3 py-2 text-sm font-semibold text-white inline-flex items-center gap-2">
      {icon}
      {title}
    </h2>
  );
}
