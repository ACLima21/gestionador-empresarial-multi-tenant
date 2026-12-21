import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { customersService } from '../services/customersService';
import { productsService } from '../services/productsService';
import { tenantsService } from '../services/tenantsService';
import { usersService } from '../services/usersService';
import { useAuthStore } from '../store/authStore';
import type { Tenant, User } from '../types';
import { CustomersPage } from './customers/CustomersPage';
import { ProductsListPage } from './products/ProductsListPage';
import { TenantSettingsPage } from './settings/TenantSettingsPage';
import { UsersPage } from './users/UsersPage';

vi.mock('../services/customersService', () => ({
  customersService: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../services/productsService', () => ({
  productsService: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../services/usersService', () => ({
  usersService: {
    list: vi.fn(),
    create: vi.fn(),
    changeRole: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../services/tenantsService', () => ({
  tenantsService: {
    getCurrent: vi.fn(),
    updateCurrent: vi.fn(),
  },
}));

const MOCK_TENANT: Tenant = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Corporación Andina S.A.',
  subdomain: 'andina',
  plan: 'enterprise',
  status: 'active',
  settings: {
    branding: { primaryColor: '#2563eb', secondaryColor: '#475569', logoUrl: null },
    locale: 'es-EC',
    currency: 'USD',
    timezone: 'America/Guayaquil',
  },
};

const ADMIN_USER: User = {
  id: 'u-admin',
  email: 'admin@andina.com',
  fullName: 'Héctor Robles',
  role: 'admin',
  tenantId: MOCK_TENANT.id,
};

const OPERATOR_USER: User = {
  id: 'u-op',
  email: 'op@andina.com',
  fullName: 'Operador Demo',
  role: 'operator',
  tenantId: MOCK_TENANT.id,
};

describe('Páginas CRUD del MVP conectadas a la API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      token: 'jwt-valid',
      user: ADMIN_USER,
      tenant: MOCK_TENANT,
      tenants: [],
      isAuthenticated: true,
      isInitializing: false,
      isLoading: false,
      isLoggingOut: false,
      error: null,
      hydrationError: null,
      fieldErrors: {},
      requiresTenantSelection: false,
      tenantOptions: [],
      sessionMessage: null,
    });
  });

  it('CustomersPage lista clientes y permite abrir modal y crear un nuevo cliente', async () => {
    vi.mocked(customersService.list).mockResolvedValue({
      status: 'success',
      data: {
        items: [
          {
            id: 'c-1',
            name: 'Cliente Inicial',
            email: 'cliente@demo.com',
            phone: '+593 99 111 2222',
            createdAt: '2026-12-20T00:00:00Z',
            updatedAt: '2026-12-20T00:00:00Z',
          },
        ],
        page: 1,
        perPage: 10,
        total: 1,
      },
      message: 'Clientes obtenidos',
    });
    vi.mocked(customersService.create).mockResolvedValueOnce({
      status: 'success',
      data: {
        id: 'c-2',
        name: 'Comercial Norte',
        email: 'ventas@norte.com',
        phone: null,
        createdAt: '2026-12-20T00:00:00Z',
        updatedAt: '2026-12-20T00:00:00Z',
      },
      message: 'Cliente creado',
    });

    render(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Cliente Inicial')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /nuevo cliente/i }));
    fireEvent.change(screen.getByLabelText(/nombre completo o razón social/i), {
      target: { value: 'Comercial Norte' },
    });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: 'ventas@norte.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /crear cliente/i }));

    await waitFor(() => {
      expect(customersService.create).toHaveBeenCalledWith({
        name: 'Comercial Norte',
        email: 'ventas@norte.com',
        phone: null,
      });
    });
  });

  it('ProductsListPage restringe acciones de creación/edición cuando el usuario es operator', async () => {
    useAuthStore.setState({ user: OPERATOR_USER });
    vi.mocked(productsService.list).mockResolvedValueOnce({
      status: 'success',
      data: {
        items: [
          {
            id: 'p-1',
            sku: 'SKU-100',
            name: 'Impresora Térmica',
            category: 'Hardware',
            price: 199.5,
            stock: 4,
          },
        ],
        page: 1,
        perPage: 10,
        total: 1,
      },
      message: 'Productos obtenidos',
    });

    render(
      <MemoryRouter>
        <ProductsListPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Impresora Térmica')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nuevo producto/i })).not.toBeInTheDocument();
    expect(screen.getByText(/acceso de solo lectura/i)).toBeInTheDocument();
  });

  it('UsersPage impide que el admin cambie su propio rol o se elimine a sí mismo', async () => {
    vi.mocked(usersService.list).mockResolvedValueOnce({
      status: 'success',
      data: {
        items: [ADMIN_USER, OPERATOR_USER],
        page: 1,
        perPage: 10,
        total: 2,
      },
      message: 'Usuarios obtenidos',
    });

    render(
      <MemoryRouter>
        <UsersPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Héctor Robles')).toBeInTheDocument();
    expect(screen.getByText('Sesión actual')).toBeInTheDocument();
    expect(screen.getByLabelText('Rol de Operador Demo')).toBeInTheDocument();
    expect(screen.queryByLabelText('Rol de Héctor Robles')).not.toBeInTheDocument();
  });

  it('TenantSettingsPage permite al admin actualizar nombre y branding vía PATCH /tenants/me', async () => {
    const updatedTenant: Tenant = {
      ...MOCK_TENANT,
      name: 'Corporación Andina Renovada',
    };
    vi.mocked(tenantsService.updateCurrent).mockResolvedValueOnce({
      status: 'success',
      data: updatedTenant,
      message: 'Empresa actualizada',
    });

    render(
      <MemoryRouter>
        <TenantSettingsPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Nombre Comercial'), {
      target: { value: 'Corporación Andina Renovada' },
    });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => {
      expect(tenantsService.updateCurrent).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/actualizados correctamente/i)).toBeInTheDocument();
    expect(useAuthStore.getState().tenant?.name).toBe('Corporación Andina Renovada');
  });
});
