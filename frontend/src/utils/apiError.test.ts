import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { parseApiError } from './apiError';

function createAxiosError(status?: number, data?: unknown): AxiosError {
  const headers = new AxiosHeaders();
  const config = { headers, url: '/auth/login' };

  if (status === undefined) {
    return new AxiosError('Network Error', 'ERR_NETWORK', config);
  }

  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, undefined, {
    status,
    statusText: 'Error',
    headers,
    config,
    data,
  });
}

describe('parseApiError', () => {
  it('extrae errores de validación por campo desde el contrato de la API', () => {
    const error = createAxiosError(400, {
      status: 'error',
      code: 400,
      message: 'Hay campos que requieren corrección',
      data: [
        { field: 'email', message: 'El formato del correo no es válido' },
        { field: 'password', message: 'La contraseña debe tener entre 8 y 128 caracteres' },
      ],
    });

    const parsed = parseApiError(error);

    expect(parsed.code).toBe(400);
    expect(parsed.message).toBe('Hay campos que requieren corrección');
    expect(parsed.fieldErrors).toEqual({
      email: 'El formato del correo no es válido',
      password: 'La contraseña debe tener entre 8 y 128 caracteres',
    });
    expect(parsed.isAuthError).toBe(false);
    expect(parsed.isServerError).toBe(false);
  });

  it('detecta errores 401 Unauthorized y 403 Forbidden como errores de autenticación/autorización', () => {
    const unauthorized = parseApiError(
      createAxiosError(401, {
        status: 'error',
        code: 401,
        message: 'Credenciales inválidas',
        data: null,
      }),
    );

    const forbidden = parseApiError(
      createAxiosError(403, {
        status: 'error',
        code: 403,
        message: 'No tienes acceso a este tenant',
        data: null,
      }),
    );

    expect(unauthorized.isUnauthorized).toBe(true);
    expect(unauthorized.isAuthError).toBe(true);
    expect(unauthorized.isServerError).toBe(false);
    expect(unauthorized.message).toBe('Credenciales inválidas');
    expect(forbidden.isForbidden).toBe(true);
    expect(forbidden.isAuthError).toBe(true);
    expect(forbidden.message).toBe('No tienes acceso a este tenant');
  });

  it('diferencia errores 5xx del servidor respecto a errores de autenticación', () => {
    const serverError = parseApiError(
      createAxiosError(503, {
        status: 'error',
        code: 503,
        message: 'Servicio temporalmente no disponible',
        data: null,
      }),
    );

    expect(serverError.code).toBe(503);
    expect(serverError.isServerError).toBe(true);
    expect(serverError.isAuthError).toBe(false);
    expect(serverError.isNetworkError).toBe(false);
  });

  it('detecta cuando el usuario pertenece a varias empresas y extrae tenantOptions', () => {
    const parsed = parseApiError(
      createAxiosError(400, {
        status: 'error',
        code: 400,
        message: 'Perteneces a varias empresas: indica tenantId',
        data: [
          {
            id: '11111111-1111-1111-1111-111111111111',
            name: 'Empresa Uno',
            subdomain: 'uno',
            role: 'admin',
          },
          {
            id: '22222222-2222-2222-2222-222222222222',
            name: 'Empresa Dos',
            subdomain: 'dos',
            role: 'operator',
          },
        ],
      }),
    );

    expect(parsed.requiresTenantSelection).toBe(true);
    expect(parsed.tenantOptions).toHaveLength(2);
    expect(parsed.tenantOptions[0].subdomain).toBe('uno');
  });

  it('devuelve un mensaje amigable ante error de red', () => {
    const parsed = parseApiError(createAxiosError());

    expect(parsed.isNetworkError).toBe(true);
    expect(parsed.isAuthError).toBe(false);
    expect(parsed.isServerError).toBe(false);
    expect(parsed.code).toBeNull();
    expect(parsed.message).toContain('No se pudo conectar con el servidor');
  });
});
