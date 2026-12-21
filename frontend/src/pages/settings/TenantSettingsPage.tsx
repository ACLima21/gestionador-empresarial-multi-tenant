import { useState } from 'react';
import type { FormEvent } from 'react';
import { Database, Key, Palette, RefreshCw, Save, Sliders } from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { tenantsService } from '../../services/tenantsService';
import { useAuthStore } from '../../store/authStore';
import { parseApiError } from '../../utils/apiError';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function TenantSettingsPage() {
  const user = useAuthStore((state) => state.user);
  const tenant = useAuthStore((state) => state.tenant);
  const refreshTenant = useAuthStore((state) => state.refreshTenant);
  const updateTenantState = useAuthStore((state) => state.updateTenantState);

  const isAdmin = user?.role === 'admin';

  const [name, setName] = useState(tenant?.name ?? '');
  const [primaryColor, setPrimaryColor] = useState(
    tenant?.settings?.branding.primaryColor ?? '#2563eb',
  );
  const [secondaryColor, setSecondaryColor] = useState(
    tenant?.settings?.branding.secondaryColor ?? '#475569',
  );
  const [logoUrl, setLogoUrl] = useState(tenant?.settings?.branding.logoUrl ?? '');
  const [locale, setLocale] = useState(tenant?.settings?.locale ?? 'es-EC');
  const [currency, setCurrency] = useState(tenant?.settings?.currency ?? 'USD');
  const [timezone, setTimezone] = useState(tenant?.settings?.timezone ?? 'America/Guayaquil');

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSync = async () => {
    setError(null);
    await refreshTenant();
    const latest = useAuthStore.getState().tenant;
    if (latest) {
      setName(latest.name);
      setPrimaryColor(latest.settings?.branding.primaryColor ?? '#2563eb');
      setSecondaryColor(latest.settings?.branding.secondaryColor ?? '#475569');
      setLogoUrl(latest.settings?.branding.logoUrl ?? '');
      setLocale(latest.settings?.locale ?? 'es-EC');
      setCurrency(latest.settings?.currency ?? 'USD');
      setTimezone(latest.settings?.timezone ?? 'America/Guayaquil');
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isAdmin) return;

    setError(null);
    setFieldErrors({});
    setSuccessMessage(null);

    const localErrors: Record<string, string> = {};
    if (!name.trim() || name.trim().length > 120) {
      localErrors.name = 'El nombre es obligatorio (máx. 120 caracteres).';
    }
    if (!HEX_COLOR_REGEX.test(primaryColor.trim())) {
      localErrors['settings.branding.primaryColor'] = 'Usa un color hexadecimal válido (#RRGGBB).';
    }
    if (!HEX_COLOR_REGEX.test(secondaryColor.trim())) {
      localErrors['settings.branding.secondaryColor'] =
        'Usa un color hexadecimal válido (#RRGGBB).';
    }
    if (logoUrl.trim() && !/^https?:\/\//.test(logoUrl.trim())) {
      localErrors['settings.branding.logoUrl'] = 'La URL debe iniciar con http:// o https://.';
    }
    const normalizedCurrency = currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(normalizedCurrency)) {
      localErrors['settings.currency'] = 'Usa un código ISO de 3 letras (ej. USD).';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setIsSaving(true);
    try {
      const response = await tenantsService.updateCurrent({
        name: name.trim(),
        settings: {
          branding: {
            primaryColor: primaryColor.trim(),
            secondaryColor: secondaryColor.trim(),
            logoUrl: logoUrl.trim() ? logoUrl.trim() : null,
          },
          locale: locale.trim(),
          currency: normalizedCurrency,
          timezone: timezone.trim(),
        },
      });

      updateTenantState(response.data);
      setSuccessMessage('Configuración y tema visual actualizados correctamente.');
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-main)]">Configuración del Tenant</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Personalización corporativa, branding dinámico y parámetros regionales
          </p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => void handleSync()}>
          <RefreshCw className="w-4 h-4" />
          <span>Sincronizar</span>
        </Button>
      </div>

      {!isAdmin && (
        <Alert variant="info">
          Solo los administradores (<strong>admin</strong>) pueden modificar la configuración de la
          empresa.
        </Alert>
      )}

      {successMessage && <Alert variant="success">{successMessage}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs p-5 sm:p-6 space-y-6"
        noValidate
      >
        <div className="border-b border-[var(--border-subtle)] pb-3">
          <h3 className="font-semibold text-[var(--text-main)] flex items-center gap-2 text-sm">
            <Sliders className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Datos Generales</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            id="tenant-name"
            label="Nombre Comercial"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!isAdmin || isSaving}
            error={fieldErrors.name}
            required
          />
          <Input
            id="tenant-subdomain"
            label="Subdominio Tenant"
            value={tenant?.subdomain ?? ''}
            disabled
            className="font-mono"
            helperText="Identificador único de la empresa."
          />
        </div>

        <div className="border-b border-[var(--border-subtle)] pb-3 pt-2">
          <h3 className="font-semibold text-[var(--text-main)] flex items-center gap-2 text-sm">
            <Palette className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Branding y Región</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            id="tenant-primary-color"
            label="Color Primario (#RRGGBB)"
            value={primaryColor}
            onChange={(e) => setPrimaryColor(e.target.value)}
            disabled={!isAdmin || isSaving}
            className="font-mono"
            error={fieldErrors['settings.branding.primaryColor']}
          />
          <Input
            id="tenant-secondary-color"
            label="Color Secundario (#RRGGBB)"
            value={secondaryColor}
            onChange={(e) => setSecondaryColor(e.target.value)}
            disabled={!isAdmin || isSaving}
            className="font-mono"
            error={fieldErrors['settings.branding.secondaryColor']}
          />
          <div className="md:col-span-2">
            <Input
              id="tenant-logo-url"
              label="URL de Logotipo (Opcional)"
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              disabled={!isAdmin || isSaving}
              placeholder="https://miempresa.com/logo.png"
              error={fieldErrors['settings.branding.logoUrl']}
            />
          </div>
          <Input
            id="tenant-locale"
            label="Idioma / Locale"
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
            disabled={!isAdmin || isSaving}
            error={fieldErrors['settings.locale']}
          />
          <Input
            id="tenant-currency"
            label="Moneda (ISO 3 letras)"
            value={currency}
            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
            disabled={!isAdmin || isSaving}
            className="font-mono"
            error={fieldErrors['settings.currency']}
          />
          <div className="md:col-span-2">
            <Input
              id="tenant-timezone"
              label="Zona Horaria"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={!isAdmin || isSaving}
              error={fieldErrors['settings.timezone']}
            />
          </div>
        </div>

        <div className="border-b border-[var(--border-subtle)] pb-3 pt-2">
          <h3 className="font-semibold text-[var(--text-main)] flex items-center gap-2 text-sm">
            <Database className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Aislamiento Multi-Tenant</span>
          </h3>
        </div>

        <div className="p-4 bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] space-y-2 text-xs text-[var(--text-muted)]">
          <p>
            <span className="font-semibold text-[var(--text-main)]">Seguridad Multi-Tenant:</span>{' '}
            El backend valida tu JWT y membresía en cada petición;{' '}
            <code className="font-mono">X-Tenant-ID</code> aporta contexto y nunca reemplaza la
            autorización del servidor.
          </p>
          <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-main)] break-all">
            <Key className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
            <span>
              Tenant ID activo: <strong>{tenant?.id ?? '—'}</strong>
            </span>
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-end">
            <Button type="submit" isLoading={isSaving}>
              <Save className="w-4 h-4" />
              <span>Guardar Cambios</span>
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
