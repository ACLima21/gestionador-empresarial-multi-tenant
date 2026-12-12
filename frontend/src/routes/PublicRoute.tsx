import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { SessionLoader } from '../components/feedback/SessionLoader';
import { useAuthStore } from '../store/authStore';

export interface PublicRouteProps {
  children?: ReactNode;
}

interface RedirectLocationState {
  from?: {
    pathname?: string;
  };
}

function getRedirectPath(state: unknown): string {
  if (typeof state !== 'object' || state === null) {
    return '/dashboard';
  }
  const candidate = state as RedirectLocationState;
  const pathname = candidate.from?.pathname;
  if (typeof pathname === 'string' && pathname.startsWith('/') && pathname !== '/login' && pathname !== '/register') {
    return pathname;
  }
  return '/dashboard';
}

export function PublicRoute({ children }: PublicRouteProps) {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isInitializing = useAuthStore((state) => state.isInitializing);

  if (isInitializing) {
    return <SessionLoader message="Verificando sesión..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={getRedirectPath(location.state)} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
