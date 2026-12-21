import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building, Building2, Lock, Mail } from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuthStore } from '../../store/authStore';
import { validateLoginForm } from '../../utils/authValidation';

export function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);
  const error = useAuthStore((state) => state.error);
  const serverFieldErrors = useAuthStore((state) => state.fieldErrors);
  const requiresTenantSelection = useAuthStore((state) => state.requiresTenantSelection);
  const tenantOptions = useAuthStore((state) => state.tenantOptions);
  const sessionMessage = useAuthStore((state) => state.sessionMessage);
  const clearError = useAuthStore((state) => state.clearError);
  const clearSessionMessage = useAuthStore((state) => state.clearSessionMessage);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  const fieldErrors = { ...serverFieldErrors, ...localErrors };

  const clearField = (field: string) => {
    if (localErrors[field]) {
      setLocalErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearSessionMessage();
    setSuccessMessage(null);

    const payload = {
      email: email.trim(),
      password,
      ...(tenantId.trim() ? { tenantId: tenantId.trim() } : {}),
    };

    const validationErrors = validateLoginForm(payload, requiresTenantSelection);
    if (Object.keys(validationErrors).length > 0) {
      setLocalErrors(validationErrors);
      return;
    }

    setLocalErrors({});
    const success = await login(payload);

    if (success) {
      setSuccessMessage('Credenciales verificadas. Ingresando al espacio de trabajo...');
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
          <Alert variant="info" className="mb-4">
            {sessionMessage}
          </Alert>
        )}

        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}

        {successMessage && (
          <Alert variant="success" className="mb-4">
            {successMessage}
          </Alert>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <Input
            id="login-email"
            label="Correo Electrónico"
            type="email"
            autoComplete="email"
            leftIcon={<Mail className="w-4 h-4" />}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearField('email');
            }}
            disabled={isLoading}
            placeholder="usuario@empresa.com"
            error={fieldErrors.email}
            required
          />

          <Input
            id="login-password"
            label="Contraseña"
            type="password"
            autoComplete="current-password"
            showPasswordToggle
            leftIcon={<Lock className="w-4 h-4" />}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearField('password');
            }}
            disabled={isLoading}
            placeholder="••••••••"
            error={fieldErrors.password}
            required
          />

          {requiresTenantSelection && (
            <div className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-muted)] border border-[var(--border-subtle)]">
              <label
                htmlFor="login-tenant-id"
                className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
              >
                Empresa (Tenant)
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                {tenantOptions.length > 0 ? (
                  <select
                    id="login-tenant-id"
                    value={tenantId}
                    onChange={(e) => {
                      setTenantId(e.target.value);
                      clearField('tenantId');
                    }}
                    disabled={isLoading}
                    aria-invalid={Boolean(fieldErrors.tenantId)}
                    className={`w-full pl-9 pr-3 py-2 bg-[var(--bg-surface)] border ${
                      fieldErrors.tenantId
                        ? 'border-[var(--color-danger)] focus:ring-[var(--color-danger)]'
                        : 'border-[var(--border-subtle)] focus:ring-[var(--color-primary)]'
                    } rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 disabled:opacity-60`}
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
                    onChange={(e) => {
                      setTenantId(e.target.value);
                      clearField('tenantId');
                    }}
                    disabled={isLoading}
                    aria-invalid={Boolean(fieldErrors.tenantId)}
                    className={`w-full pl-9 pr-3 py-2 bg-[var(--bg-surface)] border ${
                      fieldErrors.tenantId
                        ? 'border-[var(--color-danger)] focus:ring-[var(--color-danger)]'
                        : 'border-[var(--border-subtle)] focus:ring-[var(--color-primary)]'
                    } rounded-[var(--radius-md)] text-sm text-[var(--text-main)] font-mono focus:outline-none focus:ring-2 disabled:opacity-60`}
                    placeholder="UUID de la empresa"
                    required
                  />
                )}
              </div>
              {fieldErrors.tenantId ? (
                <p role="alert" className="mt-1 text-xs text-[var(--color-danger)]">
                  {fieldErrors.tenantId}
                </p>
              ) : (
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Tu cuenta pertenece a varias empresas. Selecciona la empresa con la que deseas
                  operar.
                </p>
              )}
            </div>
          )}

          <Button type="submit" isLoading={isLoading} className="w-full mt-2">
            <span>Ingresar al Sistema</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] text-center">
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
