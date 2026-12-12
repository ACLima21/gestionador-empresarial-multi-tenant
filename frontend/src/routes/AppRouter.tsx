import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { AccountsPage } from '../pages/accounts/AccountsPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { DashboardOverviewPage } from '../pages/dashboard/DashboardOverviewPage';
import { NotFoundPage } from '../pages/error/NotFoundPage';
import { ProductsListPage } from '../pages/products/ProductsListPage';
import { TenantSettingsPage } from '../pages/settings/TenantSettingsPage';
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
            <Route path="/products" element={<ProductsListPage />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/settings" element={<TenantSettingsPage />} />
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
