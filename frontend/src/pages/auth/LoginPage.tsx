import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building, Building2, Info, Lock, Mail } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../store/authStore';

/**
 * Pantalla de inicio de sesión conectada al endpoint real POST /api/v1/auth/login.
 * Contrato de estado disponible vía useAuthStore para coordinación con Frontend 2 (Paredes).
 */
export function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);
  const error = useAuthStore((state) => state.error);
  const fieldErrors = useAuthStore((state) => state.fieldErrors);
  const requiresTenantSelection = useAuthStore((state) => state.requiresTenantSelection);
  const tenantOptions = useAuthStore((state) => state.tenantOptions);
  const sessionMessage = useAuthStore((state) => state.sessionMessage);
  const clearError = useAuthStore((state) => state.clearError);
  const clearSessionMessage = useAuthStore((state) => state.clearSessionMessage);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantId, setTenantId] = useState('');

  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearSessionMessage();

    const success = await login({
      email,
      password,
      ...(tenantId.trim() ? { tenantId: tenantId.trim() } : {}),
    });

    if (success) {
      navigate('/dashboard', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-sm p-6 sm:p-8 border border-[var(--border-subtle)]">
        <div className="text-center mb-6">
          <div className="inline-flex p-3 bg-[var(--bg-muted)] rounded-[var(--radius-lg)] mb-3">
            <Building2 className="w-7 h-7 text-[var(--color-primary)]" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-main)]">Iniciar Sesión</h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Plataforma Empresarial Multi-Tenant
          </p>
        </div>

        {sessionMessage && (
          <div
            role="status"
            className="mb-4 p-3 rounded-[var(--radius-md)] bg-[var(--bg-muted)] border border-[var(--border-subtle)] flex items-start gap-2 text-xs text-[var(--text-main)]"
          >
            <Info className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-0.5" />
            <span>{sessionMessage}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-[var(--radius-md)] bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Correo Electrónico
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                placeholder="usuario@empresa.com"
                required
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                placeholder="••••••••"
                required
              />
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
            )}
          </div>

          {requiresTenantSelection && (
            <div>
              <label
                htmlFor="login-tenant-id"
                className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
              >
                Empresa (Tenant)
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3 pointer-events-none" />
                {tenantOptions.length > 0 ? (
                  <select
                    id="login-tenant-id"
                    value={tenantId}
                    onChange={(e) => setTenantId(e.target.value)}
                    disabled={isLoading}
                    className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                    required
                  >
                    <option value="">Selecciona una empresa...</option>
                    {tenantOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name} ({option.subdomain}) — {option.role}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="login-tenant-id"
                    type="text"
                    value={tenantId}
                    onChange={(e) => setTenantId(e.target.value)}
                    disabled={isLoading}
                    className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                    placeholder="UUID de la empresa"
                    required
                  />
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Tu cuenta pertenece a varias empresas. Selecciona la empresa con la que deseas
                operar.
              </p>
            </div>
          )}

          <Button type="submit" isLoading={isLoading} className="w-full mt-2">
            <span>Ingresar al Sistema</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] text-center space-y-2">
          <p className="text-xs text-[var(--text-muted)]">
            ¿Aún no tienes una empresa registrada?{' '}
            <Link
              to="/register"
              className="font-semibold text-[var(--color-primary)] hover:underline"
            >
              Crear cuenta empresarial
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
