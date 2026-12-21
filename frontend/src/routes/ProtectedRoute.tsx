import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { SessionLoader } from '../components/feedback/SessionLoader';
import { SessionRecovery } from '../components/feedback/SessionRecovery';
import { useAuthStore } from '../store/authStore';
import type { UserRole } from '../types';

export interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children?: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const location = useLocation();
  const token = useAuthStore((state) => state.token);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isInitializing = useAuthStore((state) => state.isInitializing);
  const hydrationError = useAuthStore((state) => state.hydrationError);
  const user = useAuthStore((state) => state.user);
  const hydrateSession = useAuthStore((state) => state.hydrateSession);
  const logout = useAuthStore((state) => state.logout);

  if (isInitializing) {
    return <SessionLoader message="Validando sesión y contexto de empresa..." />;
  }

  // Si existe un token almacenado pero el backend no respondió (red/5xx), permitimos reintentar sin destruir la sesión.
  if (!isAuthenticated && token && hydrationError) {
    return (
      <SessionRecovery
        message={hydrationError}
        onRetry={() => void hydrateSession()}
        onLogout={() => void logout()}
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
