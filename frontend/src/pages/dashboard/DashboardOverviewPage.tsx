import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Package,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { authService } from '../../services/authService';
import { customersService } from '../../services/customersService';
import { productsService } from '../../services/productsService';
import { usersService } from '../../services/usersService';
import { useAuthStore } from '../../store/authStore';
import type { Product } from '../../types';
import { parseApiError } from '../../utils/apiError';

interface DashboardMetrics {
  customersTotal: number;
  productsTotal: number;
  usersTotal: number | null;
  lowStockProducts: Product[];
  apiHealthy: boolean;
}

export function DashboardOverviewPage() {
  const tenant = useAuthStore((state) => state.tenant);
  const tenants = useAuthStore((state) => state.tenants);
  const user = useAuthStore((state) => state.user);
  const canViewUsers = user?.role === 'admin' || user?.role === 'manager';

  const [metrics, setMetrics] = useState<DashboardMetrics>({
    customersTotal: 0,
    productsTotal: 0,
    usersTotal: null,
    lowStockProducts: [],
    apiHealthy: true,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchDashboard() {
      try {
        const [customersRes, productsRes, usersRes, healthRes] = await Promise.all([
          customersService.list({ page: 1, perPage: 5 }),
          productsService.list({ page: 1, perPage: 20 }),
          canViewUsers ? usersService.list({ page: 1, perPage: 1 }) : Promise.resolve(null),
          authService.checkHealth().catch(() => null),
        ]);

        if (!active) return;

        const lowStockProducts = productsRes.data.items.filter((p) => p.stock <= 5).slice(0, 5);

        setMetrics({
          customersTotal: customersRes.data.total,
          productsTotal: productsRes.data.total,
          usersTotal: usersRes ? usersRes.data.total : null,
          lowStockProducts,
          apiHealthy: healthRes?.data.service === 'up' && healthRes?.data.database === 'up',
        });
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(parseApiError(err).message);
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void fetchDashboard();
    return () => {
      active = false;
    };
  }, [canViewUsers, tenant?.id, reloadTick]);

  const handleReload = () => {
    setIsLoading(true);
    setReloadTick((prev) => prev + 1);
  };

  const statCards = [
    {
      label: 'Clientes Registrados',
      value: isLoading ? '...' : String(metrics.customersTotal),
      icon: UserCheck,
      to: '/customers',
    },
    {
      label: 'Productos en Catálogo',
      value: isLoading ? '...' : String(metrics.productsTotal),
      icon: Package,
      to: '/products',
    },
    {
      label: 'Equipo en la Empresa',
      value: isLoading
        ? '...'
        : metrics.usersTotal !== null
          ? String(metrics.usersTotal)
          : 'Solo Admin/Mgr',
      icon: Users,
      to: canViewUsers ? '/users' : '/settings',
    },
    {
      label: 'Estado API / BD',
      value: isLoading ? '...' : metrics.apiHealthy ? 'Operativo' : 'Verificar',
      icon: Activity,
      to: '/settings',
    },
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
            Operando en <strong>{tenant?.name ?? 'tu empresa'}</strong> ({tenant?.subdomain ?? '—'}
            ) con rol <span className="capitalize font-semibold">{user?.role ?? '—'}</span>.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center">
          <div className="inline-flex items-center gap-2 bg-white/15 border border-white/25 px-3 py-1.5 rounded-[var(--radius-md)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="text-xs font-medium">Sesión Validada</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleReload}
            disabled={isLoading}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Actualizar</span>
          </Button>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Métricas reales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="bg-[var(--bg-surface)] p-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs hover:border-[var(--color-primary)] transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--text-muted)] uppercase">
                  {card.label}
                </p>
                <p className="text-2xl font-bold text-[var(--text-main)] mt-1 truncate">
                  {card.value}
                </p>
              </div>
              <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-muted)] shrink-0">
                <Icon className="w-5 h-5 text-[var(--color-primary)]" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Dos columnas: alertas de stock bajo y empresas asociadas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--bg-surface)] p-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-[var(--text-main)] text-base">
              Productos con Stock Bajo (≤ 5)
            </h3>
            <Link
              to="/products"
              className="text-xs font-semibold text-[var(--color-primary)] hover:underline inline-flex items-center gap-1"
            >
              <span>Ver catálogo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {metrics.lowStockProducts.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              {isLoading
                ? 'Consultando inventario...'
                : 'No hay productos con stock crítico en este momento.'}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-sm">
              {metrics.lowStockProducts.map((product) => (
                <li
                  key={product.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-main)] truncate">{product.name}</p>
                    <p className="text-xs font-mono text-[var(--text-muted)]">{product.sku}</p>
                  </div>
                  <Badge variant={product.stock === 0 ? 'danger' : 'warning'}>
                    {product.stock} uds.
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[var(--bg-surface)] p-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-[var(--text-main)] text-base flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[var(--color-primary)]" />
              <span>Tus Empresas Activas</span>
            </h3>
            <Badge variant="primary">{tenants.length} membresía(s)</Badge>
          </div>

          {tenants.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Operando en el tenant actual: <strong>{tenant?.name ?? '—'}</strong>.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-sm">
              {tenants.map((membership) => (
                <li
                  key={membership.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-main)] truncate">
                      {membership.name}
                    </p>
                    <p className="text-xs font-mono text-[var(--text-muted)]">
                      {membership.subdomain} · {membership.role}
                    </p>
                  </div>
                  <Badge variant={membership.current ? 'success' : 'neutral'}>
                    {membership.current ? 'Activa' : 'Disponible'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
