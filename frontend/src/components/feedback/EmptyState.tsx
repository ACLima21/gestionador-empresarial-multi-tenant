import type { ReactNode } from 'react';
import { FolderOpen } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] rounded-[var(--radius-lg)]">
      <div className="p-3 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)] mb-3">
        <FolderOpen className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-[var(--text-main)]">{title}</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)] max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}