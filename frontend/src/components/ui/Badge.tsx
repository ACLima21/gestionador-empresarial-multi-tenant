import type { ReactNode } from 'react';

export type BadgeVariant = 'primary' | 'success' | 'danger' | 'warning' | 'neutral';

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  primary: 'bg-[var(--bg-muted)] text-[var(--color-primary)] border-[var(--border-subtle)]',
  success:
    'bg-[var(--bg-success-subtle)] text-[var(--color-success)] border-[var(--border-success)]',
  danger:
    'bg-[var(--bg-danger-subtle)] text-[var(--color-danger)] border-[var(--border-danger)]',
  warning:
    'bg-[var(--bg-warning-subtle)] text-[var(--color-warning)] border-[var(--border-warning)]',
  neutral: 'bg-[var(--bg-muted)] text-[var(--text-muted)] border-[var(--border-subtle)]',
};

export function Badge({ children, variant = 'neutral', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full border ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
