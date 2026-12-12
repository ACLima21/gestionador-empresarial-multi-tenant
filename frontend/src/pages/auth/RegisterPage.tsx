import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, Globe, Lock, Mail, User } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../store/authStore';

/**
 * Pantalla de registro de nueva empresa y primer usuario administrador
 * conectada al endpoint real POST /api/v1/auth/register.
 */
export function RegisterPage() {
  const navigate = useNavigate();
  const register = useAuthStore((state) => state.register);
  const isLoading = useAuthStore((state) => state.isLoading);
  const error = useAuthStore((state) => state.error);
  const fieldErrors = useAuthStore((state) => state.fieldErrors);
  const clearError = useAuthStore((state) => state.clearError);

  const [companyName, setCompanyName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const success = await register({
      companyName,
      subdomain,
      fullName,
      email,
      password,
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
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-main)]">
            Registrar Empresa
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Crea tu entorno multi-tenant y tu usuario administrador
          </p>
        </div>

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
              htmlFor="register-company"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Nombre de la Empresa
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
              <input
                id="register-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                disabled={isLoading}
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                placeholder="Ej. Corporación Andina S.A."
                required
              />
            </div>
            {fieldErrors.companyName && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.companyName}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-subdomain"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Subdominio (Tenant)
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
              <input
                id="register-subdomain"
                type="text"
                value={subdomain}
                onChange={(e) => setSubdomain(e.target.value)}
                disabled={isLoading}
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                placeholder="andina-corp"
                required
              />
            </div>
            {fieldErrors.subdomain && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.subdomain}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-fullname"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Nombre Completo (Administrador)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
              <input
                id="register-fullname"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={isLoading}
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                placeholder="Nombre y apellido"
                required
              />
            </div>
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Correo Electrónico
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                placeholder="admin@empresa.com"
                required
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] disabled:opacity-60"
                placeholder="Mínimo 8 caracteres"
                required
              />
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
            )}
          </div>

          <Button type="submit" isLoading={isLoading} className="w-full mt-2">
            <span>Crear Empresa e Ingresar</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] text-center">
          <p className="text-xs text-[var(--text-muted)]">
            ¿Ya tienes una cuenta?{' '}
            <Link
              to="/login"
              className="font-semibold text-[var(--color-primary)] hover:underline"
            >
              Iniciar sesión
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
