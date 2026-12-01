import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  Building2, 
  LayoutDashboard, 
  Package, 
  Users, 
  Settings, 
  LogOut,
  ShieldCheck,
  Building
} from 'lucide-react';
import { useTenantStore } from '../store/tenantStore';

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const location = useLocation();
  const { currentTenant, currentUser } = useTenantStore();

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Productos', path: '/products', icon: Package },
    { label: 'Cuentas / Sedes', path: '/accounts', icon: Users },
    { label: 'Configuración', path: '/settings', icon: Settings },
  ];

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col justify-between shadow-xl">
        <div>
          {/* Brand & Tenant Indicator */}
          <div className="p-5 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Building2 className="w-7 h-7 text-blue-400" />
              <div>
                <span className="font-bold text-lg tracking-wide text-white">MultiTenant</span>
                <span className="text-xs text-blue-400 block font-mono">ERP Enterprise</span>
              </div>
            </div>

            {/* Active Tenant Box */}
            <div className="mt-4 p-2.5 bg-slate-800/80 rounded-lg border border-slate-700">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                <Building className="w-3.5 h-3.5 text-blue-400" />
                <span>Empresa Activa</span>
              </div>
              <p className="font-semibold text-sm text-white truncate">
                {currentTenant?.name || 'Sin Tenant'}
              </p>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="text-[11px] text-emerald-400 font-mono uppercase">
                  Plan {currentTenant?.plan}
                </span>
              </div>
            </div>
          </div>

          {/* Navigation links */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Session Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-xs border border-blue-500/30">
                {currentUser?.fullName.charAt(0) || 'U'}
              </div>
              <div className="text-xs">
                <p className="font-medium text-white truncate max-w-[110px]">
                  {currentUser?.fullName}
                </p>
                <div className="flex items-center gap-1 text-slate-400">
                  <ShieldCheck className="w-3 h-3 text-blue-400" />
                  <span className="capitalize">{currentUser?.role}</span>
                </div>
              </div>
            </div>
          </div>

          <Link
            to="/login"
            className="flex items-center justify-center gap-2 w-full py-1.5 px-3 rounded text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 transition-colors border border-rose-500/20"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar Sesión</span>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between shadow-xs">
          <div>
            <h1 className="text-base font-semibold text-slate-800">
              Sistema de Gestión Multi-Tenant
            </h1>
            <p className="text-xs text-slate-500">Sprint 1 — Base Frontend Ejecutable</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              Tenant ID: <code className="text-blue-600">{currentTenant?.id}</code>
            </span>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-8 bg-slate-50/70">
          {children}
        </main>
      </div>
    </div>
  );
};
