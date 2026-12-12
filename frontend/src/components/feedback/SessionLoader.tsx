import { Loader2 } from 'lucide-react';

export interface SessionLoaderProps {
  message?: string;
}

export function SessionLoader({ message = 'Verificando sesión...' }: SessionLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 bg-[var(--bg-app)] text-[var(--text-main)]"
    >
      <div className="p-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
      </div>
      <p className="text-sm font-medium text-[var(--text-muted)]">{message}</p>
    </div>
  );
}
