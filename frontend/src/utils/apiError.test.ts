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
    expect(parsed.isUnauthorized).toBe(false);
  });

  it('detecta errores 401 Unauthorized y 403 Forbidden', () => {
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
    expect(unauthorized.message).toBe('Credenciales inválidas');
    expect(forbidden.isForbidden).toBe(true);
    expect(forbidden.message).toBe('No tienes acceso a este tenant');
  });

  it('detecta cuando se requiere tenantId mediante error estructurado por campo', () => {
    const parsed = parseApiError(
      createAxiosError(400, {
        status: 'error',
        code: 400,
        message: 'Hay campos que requieren corrección',
        data: [{ field: 'tenantId', message: 'Debes seleccionar una empresa.' }],
      }),
    );

    expect(parsed.requiresTenantSelection).toBe(true);
    expect(parsed.fieldErrors.tenantId).toBe('Debes seleccionar una empresa.');
  });

  it('devuelve un mensaje amigable ante error de red', () => {
    const parsed = parseApiError(createAxiosError());

    expect(parsed.isNetworkError).toBe(true);
    expect(parsed.code).toBeNull();
    expect(parsed.message).toContain('No se pudo conectar con el servidor');
  });
});