import { Activity, Building2, CheckCircle2, ShieldCheck, User } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export function DashboardOverviewPage() {
  const tenant = useAuthStore((state) => state.tenant);
  const user = useAuthStore((state) => state.user);

  const stats = [
    { label: 'Empresa Activa', value: tenant?.name ?? '—', icon: Building2 },
    { label: 'Plan del Tenant', value: tenant?.plan ?? '—', icon: Activity },
    { label: 'Rol de Sesión', value: user?.role ?? '—', icon: ShieldCheck },
    { label: 'Estado del Tenant', value: tenant?.status ?? '—', icon: User },
  ];

  return (
    <div className="space-y-6">
      {/* Banner de bienvenida */}
      <div className="bg-[var(--color-primary)] rounded-[var(--radius-lg)] p-6 text-white shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-wider opacity-85 font-semibold">
            Resumen General
          </span>
          <h2 className="text-xl sm:text-2xl font-bold mt-1">
            Bienvenido, {user?.fullName ?? 'Usuario'}
          </h2>
          <p className="text-sm opacity-90 mt-1">
            Operando en el entorno aislado de <strong>{tenant?.name ?? 'tu empresa'}</strong>.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 bg-white/15 border border-white/25 px-3 py-1.5 rounded-[var(--radius-md)] self-start sm:self-center">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="text-xs font-medium">Sesión Validada</span>
        </div>
      </div>

      {/* Tarjetas de contexto */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-[var(--bg-surface)] p-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--text-muted)] uppercase">
                  {item.label}
                </p>
                <p className="text-lg font-bold text-[var(--text-main)] mt-1 capitalize truncate">
                  {item.value}
                </p>
              </div>
              <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-muted)] shrink-0">
                <Icon className="w-5 h-5 text-[var(--color-primary)]" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Resumen técnico de sesión */}
      <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs">
        <h3 className="font-semibold text-[var(--text-main)] text-base mb-2">
          Contexto Multi-Tenant Activo
        </h3>
        <p className="text-sm text-[var(--text-muted)] mb-4">
          Todas las solicitudes autenticadas incluyen tu token JWT y la cabecera contextual{' '}
          <code className="font-mono text-[var(--color-primary)]">X-Tenant-ID</code>; la
          autorización y el aislamiento de datos se validan obligatoriamente en el backend.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3 bg-[var(--bg-muted)] rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
            <span className="font-semibold text-[var(--text-main)] block mb-1">
              Usuario autenticado
            </span>
            <span className="text-[var(--text-muted)] block truncate">
              {user?.email ?? '—'}
            </span>
          </div>
          <div className="p-3 bg-[var(--bg-muted)] rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
            <span className="font-semibold text-[var(--text-main)] block mb-1">
              Identificador del Tenant
            </span>
            <span className="text-[var(--text-muted)] font-mono block truncate">
              {tenant?.id ?? '—'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
