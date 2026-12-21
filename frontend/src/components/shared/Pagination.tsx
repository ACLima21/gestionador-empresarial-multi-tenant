import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui/Button';

export interface PaginationProps {
  page: number;
  perPage: number;
  total: number;
  onPageChange: (nextPage: number) => void;
  disabled?: boolean;
}

export function Pagination({
  page,
  perPage,
  total,
  onPageChange,
  disabled = false,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  if (total <= perPage && page <= 1) {
    return null;
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
      <p className="text-xs text-[var(--text-muted)]">
        Página <strong className="text-[var(--text-main)]">{page}</strong> de{' '}
        <strong className="text-[var(--text-main)]">{totalPages}</strong> ({total} registros)
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Anterior</span>
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <span>Siguiente</span>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
