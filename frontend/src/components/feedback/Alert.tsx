import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export type AlertVariant = 'error' | 'success' | 'info';

export interface AlertProps {
  variant: AlertVariant;
  children: ReactNode;
  className?: string;
}

const variantStyles: Record<
  AlertVariant,
  { container: string; icon: ReactNode; role: 'alert' | 'status' }
> = {
  error: {
    container:
      'bg-[var(--bg-danger-subtle)] border-[var(--border-danger)] text-[var(--color-danger)]',
    icon: <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />,
    role: 'alert',
  },
  success: {
    container:
      'bg-[var(--bg-success-subtle)] border-[var(--border-success)] text-[var(--color-success)]',
    icon: <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />,
    role: 'status',
  },
  info: {
    container: 'bg-[var(--bg-muted)] border-[var(--border-subtle)] text-[var(--text-main)]',
    icon: <Info className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-0.5" />,
    role: 'status',
  },
};

export function Alert({ variant, children, className = '' }: AlertProps) {
  const style = variantStyles[variant];

  return (
    <div
      role={style.role}
      className={`p-3 rounded-[var(--radius-md)] border flex items-start gap-2 text-xs ${style.container} ${className}`}
    >
      {style.icon}
      <div className="flex-1">{children}</div>
    </div>
  );
}
