import React from 'react';
import { Sliders, Save, Database, Key } from 'lucide-react';
import { useTenantStore } from '../../store/tenantStore';

export const TenantSettingsPage: React.FC = () => {
  const { currentTenant } = useTenantStore();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Configuración del Tenant</h2>
        <p className="text-xs text-slate-500 mt-0.5">Parámetros corporativos y conexión a la base de datos de la organización</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-6 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2 text-sm">
            <Sliders className="w-4 h-4 text-blue-600" />
            Datos Generales de la Empresa
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Nombre Comercial</label>
            <input 
              type="text" 
              defaultValue={currentTenant?.name}
              className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-slate-50 text-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Subdominio Tenant</label>
            <input 
              type="text" 
              defaultValue={`${currentTenant?.subdomain}.app.com`}
              disabled
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-100 text-slate-500 font-mono"
            />
          </div>
        </div>

        <div className="border-b border-slate-100 pb-4 pt-2">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2 text-sm">
            <Database className="w-4 h-4 text-emerald-600" />
            Aislamiento de Datos Multi-Tenant
          </h3>
        </div>

        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs text-slate-600">
          <p><span className="font-semibold text-slate-700">Estrategia de Multi-Tenancy:</span> Tenant-ID discriminatorio en esquema compartido (definido con BD / DevOps - Cedeño).</p>
          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-700">
            <Key className="w-3.5 h-3.5 text-blue-600" />
            <span>X-Tenant-ID Header: <strong>{currentTenant?.id}</strong></span>
          </div>
        </div>

        <div className="flex justify-end">
          <button className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition shadow-xs">
            <Save className="w-4 h-4" />
            <span>Guardar Cambios</span>
          </button>
        </div>
      </div>
    </div>
  );
};
