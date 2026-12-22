import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Building,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ResponsiveContainer } from '../components/shared/ResponsiveContainer';
import { Button } from '../components/ui/Button';
import { useAuthStore } from '../store/authStore';
import type { UserRole } from '../types';

export interface AppLayoutProps {
  children?: ReactNode;
}

interface NavItem {
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
  allowedRoles?: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Clientes', path: '/customers', icon: UserCheck },
  { label: 'Productos', path: '/products', icon: Package },
  { label: 'Inventario', path: '/inventory', icon: ClipboardList },
  { label: 'Ventas', path: '/sales', icon: ShoppingCart },
  { label: 'Usuarios y Roles', path: '/users', icon: Users, allowedRoles: ['admin', 'manager'] },
  { label: 'Configuración', path: '/settings', icon: Settings },
];

export function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const tenant = useAuthStore((state) => state.tenant);
  const tenants = useAuthStore((state) => state.tenants);
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const switchTenant = useAuthStore((state) => state.switchTenant);
  const logout = useAuthStore((state) => state.logout);

  const handleSwitchTenant = async (nextTenantId: string) => {
    const switched = await switchTenant(nextTenantId);
    if (switched) {
      closeSidebar();
      navigate('/dashboard', { replace: true });
    }
  };

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.allowedRoles || (user && item.allowedRoles.includes(user.role)),
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const closeSidebar = () => setIsSidebarOpen(false);

  return (
    <div className="min-h-screen flex bg-[var(--bg-app)] text-[var(--text-main)] font-sans">
      {/* Overlay móvil */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar colapsable (drawer en < lg, fijo en >= lg) */}
      <aside
        aria-label="Navegación principal"
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] flex flex-col justify-between transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="overflow-y-auto">
          {/* Marca y botón de cierre móvil */}
          <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-7 h-7 shrink-0 text-[var(--color-primary)]" />
                <div className="min-w-0">
                  <span className="font-bold text-base tracking-wide text-[var(--text-main)] block truncate">
                    MultiTenant
                  </span>
                  <span className="text-xs text-[var(--color-primary)] block font-mono truncate">
                    ERP Enterprise
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSidebar}
                aria-label="Cerrar menú"
                className="p-1.5 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:bg-[var(--bg-muted)] lg:hidden cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Empresa activa */}
            <div className="mt-4 p-3 bg-[var(--bg-muted)] rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-1.5 text-xs text-[var(--text-muted)] mb-1">
                <span className="inline-flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
                  <span>Empresa Activa</span>
                </span>
                {tenants.length > 1 && (
                  <span className="font-mono text-[10px] text-[var(--color-primary)]">
                    {tenants.length} emp.
                  </span>
                )}
              </div>
              <p className="font-semibold text-sm text-[var(--text-main)] truncate">
                {tenant?.name ?? 'Sin empresa'}
              </p>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="inline-block w-2 h-2 rounded-full bg-[var(--color-primary)]" />
                <span className="text-[11px] text-[var(--text-muted)] font-mono uppercase truncate">
                  Plan {tenant?.plan ?? '—'} · {tenant?.subdomain ?? '—'}
                </span>
              </div>
              {tenants.length > 1 && (
                <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)]">
                  <label
                    htmlFor="sidebar-tenant-switcher"
                    className="flex items-center gap-1 text-[10px] font-semibold uppercase text-[var(--text-muted)] mb-1"
                  >
                    <ArrowLeftRight className="w-3 h-3 text-[var(--color-primary)]" />
                    <span>Cambiar empresa</span>
                  </label>
                  <select
                    id="sidebar-tenant-switcher"
                    value={tenant?.id ?? ''}
                    disabled={isLoading}
                    onChange={(e) => void handleSwitchTenant(e.target.value)}
                    className="w-full px-2 py-1 text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-[var(--text-main)]"
                  >
                    {tenants.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Enlaces de navegación */}
          <nav className="p-3 space-y-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={closeSidebar}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-[var(--radius-md)] text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--color-primary)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sesión del usuario */}
        <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-muted)]">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {user?.fullName.charAt(0).toUpperCase() ?? 'U'}
            </div>
            <div className="text-xs min-w-0">
              <p className="font-medium text-[var(--text-main)] truncate">
                {user?.fullName ?? 'Usuario'}
              </p>
              <div className="flex items-center gap-1 text-[var(--text-muted)]">
                <ShieldCheck className="w-3 h-3 text-[var(--color-primary)] shrink-0" />
                <span className="capitalize truncate">{user?.role ?? '—'}</span>
              </div>
            </div>
          </div>

          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => void handleLogout()}
            className="w-full"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar Sesión</span>
          </Button>
        </div>
      </aside>

      {/* Área principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Abrir menú de navegación"
              className="p-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] text-[var(--text-main)] hover:bg-[var(--bg-muted)] lg:hidden cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-[var(--text-main)] truncate">
                Sistema de Gestión Multi-Tenant
              </h1>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {tenant?.name ?? 'Sesión autenticada'}
              </p>
            </div>
          </div>

          {tenant && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)] border border-[var(--border-subtle)] shrink-0">
              <span>Tenant:</span>
              <code className="text-[var(--color-primary)] font-mono">{tenant.subdomain}</code>
            </span>
          )}
        </header>

        <main className="flex-1 overflow-y-auto py-6">
          <ResponsiveContainer>{children ?? <Outlet />}</ResponsiveContainer>
        </main>
      </div>
    </div>
  );
}
