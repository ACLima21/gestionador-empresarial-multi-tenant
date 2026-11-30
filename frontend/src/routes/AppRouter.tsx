import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { LoginPage } from '../pages/auth/LoginPage';
import { DashboardOverviewPage } from '../pages/dashboard/DashboardOverviewPage';
import { ProductsListPage } from '../pages/products/ProductsListPage';
import { AccountsPage } from '../pages/accounts/AccountsPage';
import { TenantSettingsPage } from '../pages/settings/TenantSettingsPage';
import { NotFoundPage } from '../pages/error/NotFoundPage';

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rutas Públicas / Auth */}
        <Route path="/login" element={<LoginPage />} />

        {/* Rutas Privadas del Tenant (dentro del Layout principal) */}
        <Route
          path="/dashboard"
          element={
            <AppLayout>
              <DashboardOverviewPage />
            </AppLayout>
          }
        />
        <Route
          path="/products"
          element={
            <AppLayout>
              <ProductsListPage />
            </AppLayout>
          }
        />
        <Route
          path="/accounts"
          element={
            <AppLayout>
              <AccountsPage />
            </AppLayout>
          }
        />
        <Route
          path="/settings"
          element={
            <AppLayout>
              <TenantSettingsPage />
            </AppLayout>
          }
        />

        {/* Redirección por defecto */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        
        {/* Ruta 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
};
