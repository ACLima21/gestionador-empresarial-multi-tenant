import React from 'react';
import { Building, MapPin, Phone, Shield } from 'lucide-react';
import type { AccountBranch } from '../../types';

export const AccountsPage: React.FC = () => {
  const branches: AccountBranch[] = [
    { id: '1', name: 'Sede Principal - Matriz', city: 'Quito, Pichincha', phone: '+593 2 299 0001', isMain: true },
    { id: '2', name: 'Sucursal Guayaquil Norte', city: 'Guayaquil, Guayas', phone: '+593 4 288 0002', isMain: false },
    { id: '3', name: 'Centro de Distribución Cuenca', city: 'Cuenca, Azuay', phone: '+593 7 244 0003', isMain: false },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Cuentas y Sedes Empresariales</h2>
        <p className="text-xs text-slate-500 mt-0.5">Gestión de sedes y puntos de venta del Tenant</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {branches.map((b) => (
          <div key={b.id} className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                  <Building className="w-5 h-5" />
                </div>
                {b.isMain ? (
                  <span className="text-[11px] font-semibold bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Shield className="w-3 h-3" /> Matriz
                  </span>
                ) : (
                  <span className="text-[11px] font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                    Sucursal
                  </span>
                )}
              </div>
              <h3 className="font-semibold text-slate-800 text-base">{b.name}</h3>
              <div className="mt-3 space-y-1.5 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{b.city}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{b.phone}</span>
                </div>
              </div>
            </div>
            <div className="mt-5 pt-3 border-t border-slate-100">
              <button className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                Ver detalles de sede →
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
