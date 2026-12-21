import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Globe, Lock, Mail, User } from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuthStore } from '../../store/authStore';
import { slugifySubdomain, validateRegisterForm } from '../../utils/authValidation';

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useAuthStore((state) => state.register);
  const isLoading = useAuthStore((state) => state.isLoading);
  const error = useAuthStore((state) => state.error);
  const serverFieldErrors = useAuthStore((state) => state.fieldErrors);
  const clearError = useAuthStore((state) => state.clearError);

  const [companyName, setCompanyName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [isSubdomainEdited, setIsSubdomainEdited] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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

  const handleCompanyNameChange = (value: string) => {
    setCompanyName(value);
    clearField('companyName');
    if (!isSubdomainEdited) {
      setSubdomain(slugifySubdomain(value));
      clearField('subdomain');
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSuccessMessage(null);

    const payload = {
      companyName: companyName.trim(),
      subdomain: subdomain.trim().toLowerCase(),
      fullName: fullName.trim(),
      email: email.trim(),
      password,
    };

    const validationErrors = validateRegisterForm(payload, confirmPassword);
    if (Object.keys(validationErrors).length > 0) {
      setLocalErrors(validationErrors);
      return;
    }

    setLocalErrors({});
    const success = await register(payload);

    if (success) {
      setSuccessMessage('Empresa registrada con éxito. Redirigiendo al panel...');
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
            id="register-company"
            label="Nombre de la Empresa"
            type="text"
            leftIcon={<Building2 className="w-4 h-4" />}
            value={companyName}
            onChange={(e) => handleCompanyNameChange(e.target.value)}
            disabled={isLoading}
            placeholder="Ej. Corporación Andina S.A."
            error={fieldErrors.companyName}
            required
          />

          <Input
            id="register-subdomain"
            label="Subdominio (Tenant)"
            type="text"
            leftIcon={<Globe className="w-4 h-4" />}
            value={subdomain}
            onChange={(e) => {
              setIsSubdomainEdited(true);
              setSubdomain(e.target.value.toLowerCase());
              clearField('subdomain');
            }}
            disabled={isLoading}
            className="font-mono"
            placeholder="andina-corp"
            helperText="3 a 30 caracteres: minúsculas, números y guiones medios."
            error={fieldErrors.subdomain}
            required
          />

          <Input
            id="register-fullname"
            label="Nombre Completo (Administrador)"
            type="text"
            autoComplete="name"
            leftIcon={<User className="w-4 h-4" />}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              clearField('fullName');
            }}
            disabled={isLoading}
            placeholder="Nombre y apellido"
            error={fieldErrors.fullName}
            required
          />

          <Input
            id="register-email"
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
            placeholder="admin@empresa.com"
            error={fieldErrors.email}
            required
          />

          <Input
            id="register-password"
            label="Contraseña"
            type="password"
            autoComplete="new-password"
            showPasswordToggle
            leftIcon={<Lock className="w-4 h-4" />}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearField('password');
            }}
            disabled={isLoading}
            placeholder="Mínimo 8 caracteres"
            helperText="Entre 8 y 128 caracteres."
            error={fieldErrors.password}
            required
          />

          <Input
            id="register-confirm-password"
            label="Confirmar Contraseña"
            type="password"
            autoComplete="new-password"
            showPasswordToggle
            leftIcon={<Lock className="w-4 h-4" />}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              clearField('confirmPassword');
            }}
            disabled={isLoading}
            placeholder="Repite tu contraseña"
            error={fieldErrors.confirmPassword}
            required
          />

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
