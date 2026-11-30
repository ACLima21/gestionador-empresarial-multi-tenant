import React from 'react';
import { Package, Users, DollarSign, Activity, CheckCircle2 } from 'lucide-react';
import { useTenantStore } from '../../store/tenantStore';

export const DashboardOverviewPage: React.FC = () => {
  const { currentTenant } = useTenantStore();

  const stats = [
    { label: 'Productos Activos', value: '142', icon: Package, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Cuentas / Sedes', value: '4', icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Ventas del Mes', value: '$24,580', icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Estado del Servicio', value: 'Operativo', icon: Activity, color: 'text-violet-600', bg: 'bg-violet-50' },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg flex justify-between items-center">
        <div>
          <span className="text-xs uppercase tracking-wider text-blue-300 font-semibold">Resumen General</span>
          <h2 className="text-2xl font-bold mt-1">Bienvenido a {currentTenant?.name}</h2>
          <p className="text-sm text-slate-300 mt-1">
            Entorno multi-tenant aislado para la gestión de productos, inventario y cuentas corporativas.
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 bg-blue-500/20 border border-blue-400/30 px-3 py-1.5 rounded-xl">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-medium text-blue-200">Tenant Conectado</span>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {stats.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div key={idx} className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">{s.label}</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{s.value}</p>
              </div>
              <div className={`p-3 rounded-xl ${s.bg}`}>
                <Icon className={`w-6 h-6 ${s.color}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Info card for team */}
      <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-xs">
        <h3 className="font-semibold text-slate-800 text-lg mb-2">Estado del Sprint 1 (Base Técnica)</h3>
        <p className="text-sm text-slate-600 mb-4">
          Esta interfaz representa la estructura base del Frontend inicial ejecutable para el sistema multi-tenant.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <span className="font-semibold text-slate-700 block mb-1">Frontend 1 (Robles):</span>
            <span className="text-slate-600">Enrutamiento, Vite, Tailwind CSS, TypeScript y arquitectura de páginas base configurada.</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <span className="font-semibold text-slate-700 block mb-1">Frontend 2 (Paredes):</span>
            <span className="text-slate-600">Base lista para integrar componentes visuales, formularios de negocio y tablas responsive.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
