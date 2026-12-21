import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { CustomersPage } from '../pages/customers/CustomersPage';
import { DashboardOverviewPage } from '../pages/dashboard/DashboardOverviewPage';
import { NotFoundPage } from '../pages/error/NotFoundPage';
import { InventoryPage } from '../pages/inventory/InventoryPage';
import { ProductsListPage } from '../pages/products/ProductsListPage';
import { SalesPage } from '../pages/sales/SalesPage';
import { TenantSettingsPage } from '../pages/settings/TenantSettingsPage';
import { UsersPage } from '../pages/users/UsersPage';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicRoute } from './PublicRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rutas públicas de acceso (redirigen al dashboard si ya existe sesión) */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Rutas protegidas del Tenant autenticado */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardOverviewPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/products" element={<ProductsListPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/sales" element={<SalesPage />} />
            <Route path="/settings" element={<TenantSettingsPage />} />
            <Route path="/accounts" element={<Navigate to="/users" replace />} />

            {/* Gestión de usuarios restringida a Admin y Manager */}
            <Route element={<ProtectedRoute allowedRoles={['admin', 'manager']} />}>
              <Route path="/users" element={<UsersPage />} />
            </Route>
          </Route>
        </Route>

        {/* Redirección por defecto */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* Ruta 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
