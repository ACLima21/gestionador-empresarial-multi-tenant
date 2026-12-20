import { LogOut, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '../ui/Button';

export interface SessionRecoveryProps {
  message: string;
  onRetry: () => void;
  onLogout: () => void;
  isRetrying?: boolean;
}

export function SessionRecovery({
  message,
  onRetry,
  onLogout,
  isRetrying = false,
}: SessionRecoveryProps) {
  return (
    <div
      role="alert"
      className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-app)] text-[var(--text-main)]"
    >
      <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-lg)] shadow-sm p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-[var(--bg-muted)] text-[var(--color-primary)] flex items-center justify-center">
          <WifiOff className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[var(--text-main)]">
            No se pudo validar tu sesión
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">{message}</p>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Tu sesión local se conserva intacta. Puedes reintentar cuando el servidor vuelva a estar
          disponible.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Button
            type="button"
            onClick={onRetry}
            isLoading={isRetrying}
            className="flex-1"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reintentar</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={onLogout}
            disabled={isRetrying}
            className="flex-1"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar Sesión</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
