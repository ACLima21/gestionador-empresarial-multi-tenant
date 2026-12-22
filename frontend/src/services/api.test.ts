import { AxiosError, AxiosHeaders } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import api, { configureApiAuth } from './api';
import { authService } from './authService';

describe('Cliente HTTP api (interceptores) y authService', () => {
  const originalAdapter = api.defaults.adapter;

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    configureApiAuth({
      getToken: () => null,
      getTenantId: () => null,
      onUnauthorized: () => undefined,
    });
  });

  it('adjunta Authorization y X-Tenant-ID cuando existe una sesión autenticada', async () => {
    let capturedHeaders: Record<string, unknown> = {};
    let capturedUrl: string | undefined;

    const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      capturedUrl = config.url;
      capturedHeaders = {
        authorization: config.headers.get('Authorization'),
        tenantId: config.headers.get('X-Tenant-ID'),
      };
      return {
        data: { status: 'success', data: [], message: 'Empresas obtenidas' },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };

    api.defaults.adapter = mockAdapter;
    configureApiAuth({
      getToken: () => 'jwt-token-123',
      getTenantId: () => '11111111-1111-1111-1111-111111111111',
      onUnauthorized: () => undefined,
    });

    await authService.getUserTenants();

    expect(capturedUrl).toBe('/auth/tenants');
    expect(capturedHeaders.authorization).toBe('Bearer jwt-token-123');
    expect(capturedHeaders.tenantId).toBe('11111111-1111-1111-1111-111111111111');
  });

  it('no envía Authorization ni X-Tenant-ID cuando no existe token', async () => {
    let capturedHeaders: Record<string, unknown> = {};

    const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      capturedHeaders = {
        authorization: config.headers.get('Authorization'),
        tenantId: config.headers.get('X-Tenant-ID'),
      };
      return {
        data: { status: 'success', data: {}, message: 'ok' },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };

    api.defaults.adapter = mockAdapter;
    configureApiAuth({
      getToken: () => null,
      getTenantId: () => '11111111-1111-1111-1111-111111111111',
      onUnauthorized: () => undefined,
    });

    await api.get('/health');

    expect(capturedHeaders.authorization).toBeUndefined();
    expect(capturedHeaders.tenantId).toBeUndefined();
  });

  it('no envía Authorization ni X-Tenant-ID en rutas públicas de login y registro aunque exista un token previo', async () => {
    let capturedHeaders: Record<string, unknown> = {};

    const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      capturedHeaders = {
        authorization: config.headers.get('Authorization'),
        tenantId: config.headers.get('X-Tenant-ID'),
      };
      return {
        data: { status: 'success', data: {}, message: 'ok' },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };

    api.defaults.adapter = mockAdapter;
    configureApiAuth({
      getToken: () => 'stale-token',
      getTenantId: () => '11111111-1111-1111-1111-111111111111',
      onUnauthorized: () => undefined,
    });

    await api.post('/auth/login', { email: 'admin@empresa.com', password: 'password123' });
    expect(capturedHeaders.authorization).toBeUndefined();
    expect(capturedHeaders.tenantId).toBeUndefined();

    await api.post('/auth/register', { companyName: 'Test' });
    expect(capturedHeaders.authorization).toBeUndefined();
    expect(capturedHeaders.tenantId).toBeUndefined();
  });

  it('dispara onUnauthorized ante un 401 en rutas protegidas', async () => {
    const onUnauthorized = vi.fn();

    const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: new AxiosHeaders(),
        config,
        data: { status: 'error', code: 401, data: null, message: 'Sesión expirada' },
      });
    };

    api.defaults.adapter = mockAdapter;
    configureApiAuth({
      getToken: () => 'expired-token',
      getTenantId: () => '11111111-1111-1111-1111-111111111111',
      onUnauthorized,
    });

    await expect(api.get('/auth/me')).rejects.toThrow();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('evita recursión del interceptor cuando POST /auth/logout responde 401', async () => {
    const onUnauthorized = vi.fn();
    let capturedMethod: string | undefined;
    let capturedUrl: string | undefined;

    const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      capturedMethod = config.method;
      capturedUrl = config.url;
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: new AxiosHeaders(),
        config,
        data: { status: 'error', code: 401, data: null, message: 'Sesión inválida o expirada' },
      });
    };

    api.defaults.adapter = mockAdapter;
    configureApiAuth({
      getToken: () => 'expired-token',
      getTenantId: () => '11111111-1111-1111-1111-111111111111',
      onUnauthorized,
    });

    await expect(authService.logout()).rejects.toThrow();
    expect(capturedMethod).toBe('post');
    expect(capturedUrl).toBe('/auth/logout');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('no dispara onUnauthorized ante respuestas 5xx del servidor', async () => {
    const onUnauthorized = vi.fn();

    const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError('Service Unavailable', 'ERR_BAD_RESPONSE', config, undefined, {
        status: 503,
        statusText: 'Service Unavailable',
        headers: new AxiosHeaders(),
        config,
        data: { status: 'error', code: 503, data: null, message: 'Servicio no disponible' },
      });
    };

    api.defaults.adapter = mockAdapter;
    configureApiAuth({
      getToken: () => 'valid-token',
      getTenantId: () => '11111111-1111-1111-1111-111111111111',
      onUnauthorized,
    });

    await expect(api.get('/auth/tenants')).rejects.toThrow();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
