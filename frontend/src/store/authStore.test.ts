import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authService } from '../services/authService';
import type { AuthResponseData, Tenant, User } from '../types';
import { clearStoredToken, getStoredToken, setStoredToken } from '../utils/authStorage';
import { useAuthStore } from './authStore';
import { useTenantStore } from './tenantStore';

vi.mock('../services/authService', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    getCurrentUser: vi.fn(),
    getCurrentTenant: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
  },
}));

const MOCK_TENANT: Tenant = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Corporación Andina S.A.',
  subdomain: 'andina',
  plan: 'enterprise',
  status: 'active',
  settings: {
    branding: {
      primaryColor: '#2563eb',
      secondaryColor: '#475569',
      logoUrl: null,
    },
    locale: 'es-EC',
    currency: 'USD',
    timezone: 'America/Guayaquil',
  },
};

const MOCK_USER: User = {
  id: '22222222-2222-2222-2222-222222222222',
  email: 'admin@andina.com',
  fullName: 'Héctor Robles',
  role: 'admin',
  tenantId: MOCK_TENANT.id,
};

const MOCK_AUTH_DATA: AuthResponseData = {
  token: 'signed.jwt.token',
  tokenType: 'Bearer',
  expiresIn: 28800,
  user: MOCK_USER,
  tenant: MOCK_TENANT,
};

function createHttpError(status: number, message: string): AxiosError {
  const headers = new AxiosHeaders();
  const config = { headers, url: '/auth/me' };

  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, undefined, {
    status,
    statusText: 'Error',
    headers,
    config,
    data: {
      status: 'error',
      code: status,
      message,
      data: null,
    },
  });
}

describe('useAuthStore', () => {
  beforeEach(() => {
    clearStoredToken();
    useTenantStore.getState().clearTenantContext();
    useAuthStore.setState({
      token: null,
      user: null,
      tenant: null,
      isAuthenticated: false,
      isInitializing: false,
      isLoading: false,
      error: null,
      fieldErrors: {},
      requiresTenantSelection: false,
      sessionMessage: null,
    });
  });

  it('inicia sesión, guarda el token y sincroniza tenantStore', async () => {
    vi.mocked(authService.login).mockResolvedValueOnce({
      status: 'success',
      data: MOCK_AUTH_DATA,
      message: 'Inicio de sesión exitoso',
    });

    const ok = await useAuthStore.getState().login({
      email: 'admin@andina.com',
      password: 'password123',
    });

    expect(ok).toBe(true);
    expect(getStoredToken()).toBe('signed.jwt.token');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user).toEqual(MOCK_USER);
    expect(useAuthStore.getState().tenant).toEqual(MOCK_TENANT);
    expect(useTenantStore.getState().currentTenant).toEqual(MOCK_TENANT);
    expect(useTenantStore.getState().currentUser).toEqual(MOCK_USER);
  });

  it('cierra sesión limpiando token, authStore y tenantStore', async () => {
    setStoredToken('signed.jwt.token');
    useAuthStore.setState({
      token: 'signed.jwt.token',
      user: MOCK_USER,
      tenant: MOCK_TENANT,
      isAuthenticated: true,
    });
    useTenantStore.getState().setCurrentTenant(MOCK_TENANT);
    useTenantStore.getState().setCurrentUser(MOCK_USER);

    await useAuthStore.getState().logout('Sesión cerrada');

    expect(getStoredToken()).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().tenant).toBeNull();
    expect(useAuthStore.getState().sessionMessage).toBe('Sesión cerrada');
    expect(useTenantStore.getState().currentTenant).toBeNull();
    expect(useTenantStore.getState().currentUser).toBeNull();
  });

  it('hidrata la sesión cuando existe un token válido en almacenamiento', async () => {
    setStoredToken('persisted.jwt.token');
    vi.mocked(authService.getCurrentUser).mockResolvedValueOnce({
      status: 'success',
      data: MOCK_USER,
      message: 'Usuario obtenido',
    });
    vi.mocked(authService.getCurrentTenant).mockResolvedValueOnce({
      status: 'success',
      data: MOCK_TENANT,
      message: 'Empresa obtenida',
    });

    await useAuthStore.getState().hydrateSession();

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().isInitializing).toBe(false);
    expect(useAuthStore.getState().user).toEqual(MOCK_USER);
    expect(useAuthStore.getState().tenant).toEqual(MOCK_TENANT);
  });

  it('limpia la sesión si el backend responde 401 durante hydrateSession', async () => {
    setStoredToken('invalid.jwt.token');
    vi.mocked(authService.getCurrentUser).mockRejectedValueOnce(
      createHttpError(401, 'Token inválido o expirado'),
    );
    vi.mocked(authService.getCurrentTenant).mockRejectedValueOnce(
      createHttpError(401, 'Token inválido o expirado'),
    );

    await useAuthStore.getState().hydrateSession();

    expect(getStoredToken()).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().isInitializing).toBe(false);
    expect(useAuthStore.getState().sessionMessage).toContain('expiró');
  });

  it('conserva el token ante error de red o fallo transitorio durante hydrateSession', async () => {
    setStoredToken('persisted.jwt.token');
    const networkError = new AxiosError('Network Error', 'ERR_NETWORK');
    vi.mocked(authService.getCurrentUser).mockRejectedValueOnce(networkError);
    vi.mocked(authService.getCurrentTenant).mockRejectedValueOnce(networkError);

    await useAuthStore.getState().hydrateSession();

    expect(getStoredToken()).toBe('persisted.jwt.token');
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().isInitializing).toBe(false);
    expect(useAuthStore.getState().error).toContain('No se pudo conectar con el servidor');
  });
});