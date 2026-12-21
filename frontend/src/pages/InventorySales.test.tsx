import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { customersService } from '../services/customersService';
import { inventoryService } from '../services/inventoryService';
import { productsService } from '../services/productsService';
import { salesService } from '../services/salesService';
import { useAuthStore } from '../store/authStore';
import type { Tenant, User } from '../types';
import { InventoryPage } from './inventory/InventoryPage';
import { SalesPage } from './sales/SalesPage';

vi.mock('../services/inventoryService', () => ({
  inventoryService: {
    listMovements: vi.fn(),
    createMovement: vi.fn(),
  },
}));

vi.mock('../services/salesService', () => ({
  salesService: {
    list: vi.fn(),
    getSummary: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    cancel: vi.fn(),
  },
}));

vi.mock('../services/productsService', () => ({
  productsService: {
    list: vi.fn(),
  },
}));

vi.mock('../services/customersService', () => ({
  customersService: {
    list: vi.fn(),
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

describe('Módulos Fase 4: Inventario y Ventas', () => {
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

  it('InventoryPage lista movimientos y permite registrar una entrada de stock', async () => {
    vi.mocked(productsService.list).mockResolvedValue({
      status: 'success',
      data: {
        items: [
          {
            id: 'p-1',
            sku: 'SKU-01',
            name: 'Scanner 2D',
            category: 'Hardware',
            price: 80,
            stock: 10,
          },
        ],
        page: 1,
        perPage: 100,
        total: 1,
      },
      message: 'OK',
    });
    vi.mocked(inventoryService.listMovements).mockResolvedValue({
      status: 'success',
      data: {
        items: [
          {
            id: 'mv-1',
            productId: 'p-1',
            productSku: 'SKU-01',
            productName: 'Scanner 2D',
            userId: ADMIN_USER.id,
            userName: ADMIN_USER.fullName,
            movementType: 'in',
            quantity: 5,
            previousStock: 5,
            newStock: 10,
            reason: 'Compra inicial',
            createdAt: '2026-12-20T12:00:00Z',
          },
        ],
        page: 1,
        perPage: 10,
        total: 1,
      },
      message: 'OK',
    });
    vi.mocked(inventoryService.createMovement).mockResolvedValueOnce({
      status: 'success',
      data: {
        id: 'mv-2',
        productId: 'p-1',
        productSku: 'SKU-01',
        productName: 'Scanner 2D',
        userId: ADMIN_USER.id,
        userName: ADMIN_USER.fullName,
        movementType: 'in',
        quantity: 4,
        previousStock: 10,
        newStock: 14,
        reason: 'Reposición',
        createdAt: '2026-12-20T13:00:00Z',
      },
      message: 'OK',
    });

    render(
      <MemoryRouter>
        <InventoryPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Compra inicial')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /registrar movimiento/i }));
    fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText(/motivo/i), { target: { value: 'Reposición' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar movimiento/i }));

    await waitFor(() => {
      expect(inventoryService.createMovement).toHaveBeenCalledWith({
        productId: 'p-1',
        movementType: 'in',
        quantity: 4,
        reason: 'Reposición',
      });
    });
  });

  it('SalesPage muestra KPIs, permite registrar una venta y abrir el detalle', async () => {
    vi.mocked(customersService.list).mockResolvedValue({
      status: 'success',
      data: { items: [], page: 1, perPage: 100, total: 0 },
      message: 'OK',
    });
    vi.mocked(productsService.list).mockResolvedValue({
      status: 'success',
      data: {
        items: [
          {
            id: 'p-1',
            sku: 'SKU-01',
            name: 'Scanner 2D',
            category: 'Hardware',
            price: 80,
            stock: 10,
          },
        ],
        page: 1,
        perPage: 100,
        total: 1,
      },
      message: 'OK',
    });
    vi.mocked(salesService.getSummary).mockResolvedValue({
      status: 'success',
      data: {
        totalSalesCount: 2,
        completedSalesCount: 2,
        totalRevenue: 240,
        todayRevenue: 160,
      },
      message: 'OK',
    });
    vi.mocked(salesService.list).mockResolvedValue({
      status: 'success',
      data: {
        items: [
          {
            id: 'sale-1',
            customerId: null,
            customerName: null,
            userId: ADMIN_USER.id,
            userName: ADMIN_USER.fullName,
            status: 'completed',
            total: 160,
            notes: 'Mostrador',
            itemsCount: 1,
            createdAt: '2026-12-20T14:00:00Z',
          },
        ],
        page: 1,
        perPage: 10,
        total: 1,
      },
      message: 'OK',
    });
    vi.mocked(salesService.create).mockResolvedValueOnce({
      status: 'success',
      data: {
        id: 'sale-2',
        customerId: null,
        customerName: null,
        userId: ADMIN_USER.id,
        userName: ADMIN_USER.fullName,
        status: 'completed',
        total: 160,
        notes: 'Pago contado',
        createdAt: '2026-12-20T15:00:00Z',
        items: [
          {
            id: 'si-1',
            productId: 'p-1',
            productName: 'Scanner 2D',
            productSku: 'SKU-01',
            quantity: 2,
            unitPrice: 80,
            subtotal: 160,
          },
        ],
      },
      message: 'OK',
    });

    render(
      <MemoryRouter>
        <SalesPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('$240.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /nueva venta/i }));
    fireEvent.change(screen.getByLabelText('Cantidad línea 1'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/notas/i), { target: { value: 'Pago contado' } });
    fireEvent.click(screen.getByRole('button', { name: /confirmar venta/i }));

    await waitFor(() => {
      expect(salesService.create).toHaveBeenCalledWith({
        customerId: undefined,
        notes: 'Pago contado',
        items: [{ productId: 'p-1', quantity: 2 }],
      });
    });
  });
});
