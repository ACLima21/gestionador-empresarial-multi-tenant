import React from 'react';
import { Plus, Search, Tag, Box } from 'lucide-react';
import type { Product } from '../../types';

export const ProductsListPage: React.FC = () => {
  const mockProducts: Product[] = [
    { id: '1', sku: 'PRD-001', name: 'Licencia Servidor Pro', category: 'Software', price: 1200, stock: 45 },
    { id: '2', sku: 'PRD-002', name: 'Terminal Punto de Venta', category: 'Hardware', price: 450, stock: 18 },
    { id: '3', sku: 'PRD-003', name: 'Lector Código de Barras 2D', category: 'Accesorios', price: 85, stock: 90 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Catálogo de Productos</h2>
          <p className="text-xs text-slate-500 mt-0.5">Gestión de productos y existencias aisladas por Tenant</p>
        </div>
        <button className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition shadow-xs">
          <Plus className="w-4 h-4" />
          <span>Nuevo Producto</span>
        </button>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400" />
        <input 
          type="text" 
          placeholder="Buscar producto por SKU o nombre..."
          className="w-full text-sm outline-none text-slate-700 bg-transparent"
        />
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <table className="w-full text-left text-sm text-slate-600">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500">
            <tr>
              <th className="px-6 py-3">SKU</th>
              <th className="px-6 py-3">Producto</th>
              <th className="px-6 py-3">Categoría</th>
              <th className="px-6 py-3">Precio Unitario</th>
              <th className="px-6 py-3">Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {mockProducts.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                <td className="px-6 py-4 font-mono text-xs text-blue-600 font-medium">{p.sku}</td>
                <td className="px-6 py-4 font-medium text-slate-800 flex items-center gap-2">
                  <Box className="w-4 h-4 text-slate-400" />
                  {p.name}
                </td>
                <td className="px-6 py-4">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                    <Tag className="w-3 h-3 text-slate-400" />
                    {p.category}
                  </span>
                </td>
                <td className="px-6 py-4 font-semibold text-slate-900">${p.price.toFixed(2)}</td>
                <td className="px-6 py-4 font-medium">
                  <span className="text-emerald-600">{p.stock} unidades</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
