import { AxiosHeaders } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';
import api, { configureApiAuth } from './api';
import { customersService } from './customersService';
import { productsService } from './productsService';
import { tenantsService } from './tenantsService';
import { usersService } from './usersService';

describe('Servicios CRUD del MVP (clientes, productos, usuarios, configuración)', () => {
  const originalAdapter = api.defaults.adapter;

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    configureApiAuth({
      getToken: () => null,
      getTenantId: () => null,
      onUnauthorized: () => undefined,
    });
  });

  function setupMockAdapter(
    onRequest: (config: InternalAxiosRequestConfig) => void,
    responseData: unknown = { items: [], page: 1, perPage: 10, total: 0 },
  ) {
    configureApiAuth({
      getToken: () => 'jwt-token',
      getTenantId: () => '11111111-1111-1111-1111-111111111111',
      onUnauthorized: () => undefined,
    });

    const adapter: AxiosAdapter = async (config) => {
      onRequest(config);
      return {
        data: { status: 'success', data: responseData, message: 'OK' },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };
    api.defaults.adapter = adapter;
  }

  it('customersService envía PATCH con null explícito cuando se borra email/phone', async () => {
    let capturedMethod = '';
    let capturedUrl = '';
    let capturedBody = '';

    setupMockAdapter((config) => {
      capturedMethod = config.method ?? '';
      capturedUrl = config.url ?? '';
      capturedBody = String(config.data ?? '');
    });

    await customersService.update('cust-1', { name: 'Cliente A', email: '', phone: null });

    expect(capturedMethod).toBe('patch');
    expect(capturedUrl).toBe('/customers/cust-1');
    expect(JSON.parse(capturedBody)).toEqual({ name: 'Cliente A', email: null, phone: null });
  });

  it('productsService envía filtros de búsqueda y categoría en GET /products', async () => {
    let capturedUrl = '';
    let capturedParams: unknown;

    setupMockAdapter((config) => {
      capturedUrl = config.url ?? '';
      capturedParams = config.params;
    });

    await productsService.list({ page: 2, perPage: 10, q: 'lector', category: 'Hardware' });

    expect(capturedUrl).toBe('/products');
    expect(capturedParams).toEqual({ page: 2, perPage: 10, q: 'lector', category: 'Hardware' });
  });

  it('usersService envía PATCH /users/{id} para cambiar rol en camelCase', async () => {
    let capturedUrl = '';
    let capturedBody = '';

    setupMockAdapter((config) => {
      capturedUrl = config.url ?? '';
      capturedBody = String(config.data ?? '');
    });

    await usersService.changeRole('u-99', { role: 'manager' });

    expect(capturedUrl).toBe('/users/u-99');
    expect(JSON.parse(capturedBody)).toEqual({ role: 'manager' });
  });

  it('tenantsService envía PATCH /tenants/me con settings completo', async () => {
    let capturedUrl = '';
    let capturedBody = '';

    setupMockAdapter((config) => {
      capturedUrl = config.url ?? '';
      capturedBody = String(config.data ?? '');
    });

    await tenantsService.updateCurrent({
      name: 'Andina Updated',
      settings: {
        branding: { primaryColor: '#1d4ed8', secondaryColor: '#334155', logoUrl: null },
        locale: 'es-EC',
        currency: 'USD',
        timezone: 'America/Guayaquil',
      },
    });

    expect(capturedUrl).toBe('/tenants/me');
    expect(JSON.parse(capturedBody)).toEqual({
      name: 'Andina Updated',
      settings: {
        branding: { primaryColor: '#1d4ed8', secondaryColor: '#334155', logoUrl: null },
        locale: 'es-EC',
        currency: 'USD',
        timezone: 'America/Guayaquil',
      },
    });
  });
});
