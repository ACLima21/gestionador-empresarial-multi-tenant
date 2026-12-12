import { AxiosError, AxiosHeaders } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import api, { configureApiAuth } from './api';

describe('Cliente HTTP api (interceptores)', () => {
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
      getToken: () => 'jwt-token-123',
      getTenantId: () => '11111111-1111-1111-1111-111111111111',
      onUnauthorized: () => undefined,
    });

    await api.get('/tenants/me');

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
});
