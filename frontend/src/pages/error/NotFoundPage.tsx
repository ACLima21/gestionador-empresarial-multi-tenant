import { Link } from 'react-router-dom';
import { AlertTriangle, Home, LogIn } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export function NotFoundPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  return (
    <div className="min-h-screen bg-[var(--bg-app)] flex items-center justify-center p-4">
      <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-sm p-8 max-w-md w-full text-center border border-[var(--border-subtle)]">
        <div className="w-16 h-16 bg-[var(--bg-muted)] text-[var(--color-primary)] rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-bold text-[var(--text-main)]">404</h1>
        <p className="text-base font-semibold text-[var(--text-main)] mt-1">
          Página no encontrada
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-2 mb-6">
          La ruta a la que intentas acceder no existe o no tienes permisos para visualizarla.
        </p>
        <Link
          to={isAuthenticated ? '/dashboard' : '/login'}
          className="inline-flex items-center justify-center gap-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-sm font-medium px-4 py-2 rounded-[var(--radius-md)] transition-colors"
        >
          {isAuthenticated ? (
            <>
              <Home className="w-4 h-4" />
              <span>Volver al Dashboard</span>
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              <span>Ir a Iniciar Sesión</span>
            </>
          )}
        </Link>
      </div>
    </div>
  );
}
