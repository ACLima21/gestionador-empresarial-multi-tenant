import { Database, Key, RefreshCw, Sliders } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../store/authStore';

export function TenantSettingsPage() {
  const tenant = useAuthStore((state) => state.tenant);
  const refreshTenant = useAuthStore((state) => state.refreshTenant);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-main)]">Configuración del Tenant</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Parámetros corporativos y contexto multi-tenant validado por el backend
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => void refreshTenant()}
        >
          <RefreshCw className="w-4 h-4" />
          <span>Sincronizar con servidor</span>
        </Button>
      </div>

      <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs p-5 sm:p-6 space-y-6">
        <div className="border-b border-[var(--border-subtle)] pb-4">
          <h3 className="font-semibold text-[var(--text-main)] flex items-center gap-2 text-sm">
            <Sliders className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Datos Generales de la Empresa</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="tenant-name"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase mb-1"
            >
              Nombre Comercial
            </label>
            <input
              id="tenant-name"
              type="text"
              value={tenant?.name ?? ''}
              readOnly
              className="w-full text-sm border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 bg-[var(--bg-muted)] text-[var(--text-main)]"
            />
          </div>
          <div>
            <label
              htmlFor="tenant-subdomain"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase mb-1"
            >
              Subdominio Tenant
            </label>
            <input
              id="tenant-subdomain"
              type="text"
              value={tenant?.subdomain ?? ''}
              readOnly
              className="w-full text-sm border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 bg-[var(--bg-muted)] text-[var(--text-muted)] font-mono"
            />
          </div>
          <div>
            <label
              htmlFor="tenant-locale"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase mb-1"
            >
              Idioma / Moneda
            </label>
            <input
              id="tenant-locale"
              type="text"
              value={
                tenant?.settings
                  ? `${tenant.settings.locale} · ${tenant.settings.currency}`
                  : 'es-EC · USD'
              }
              readOnly
              className="w-full text-sm border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 bg-[var(--bg-muted)] text-[var(--text-muted)]"
            />
          </div>
          <div>
            <label
              htmlFor="tenant-timezone"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase mb-1"
            >
              Zona Horaria
            </label>
            <input
              id="tenant-timezone"
              type="text"
              value={tenant?.settings?.timezone ?? 'America/Guayaquil'}
              readOnly
              className="w-full text-sm border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 bg-[var(--bg-muted)] text-[var(--text-muted)]"
            />
          </div>
        </div>

        <div className="border-b border-[var(--border-subtle)] pb-4 pt-2">
          <h3 className="font-semibold text-[var(--text-main)] flex items-center gap-2 text-sm">
            <Database className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Aislamiento de Datos Multi-Tenant</span>
          </h3>
        </div>

        <div className="p-4 bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] space-y-2 text-xs text-[var(--text-muted)]">
          <p>
            <span className="font-semibold text-[var(--text-main)]">Seguridad Multi-Tenant:</span>{' '}
            El backend verifica tu JWT y tu membresía activa en PostgreSQL en cada solicitud
            protegida; la cabecera <code className="font-mono">X-Tenant-ID</code> solo actúa como
            contexto.
          </p>
          <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-main)] break-all">
            <Key className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
            <span>
              Tenant ID activo: <strong>{tenant?.id ?? '—'}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
