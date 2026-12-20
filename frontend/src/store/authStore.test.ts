import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authService } from '../services/authService';
import type { AuthResponseData, Tenant, TenantMembership, User } from '../types';
import { clearStoredToken, getStoredToken, setStoredToken } from '../utils/authStorage';
import { useAuthStore } from './authStore';
import { useTenantStore } from './tenantStore';

vi.mock('../services/authService', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    getCurrentUser: vi.fn(),
    getCurrentTenant: vi.fn(),
    getUserTenants: vi.fn(),
    logout: vi.fn(),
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

const MOCK_MEMBERSHIPS: TenantMembership[] = [
  {
    id: MOCK_TENANT.id,
    name: MOCK_TENANT.name,
    subdomain: MOCK_TENANT.subdomain,
    role: 'admin',
    current: true,
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Sucursal Pacífico',
    subdomain: 'pacifico',
    role: 'manager',
    current: false,
  },
];

const MOCK_AUTH_DATA: AuthResponseData = {
  token: 'signed.jwt.token',
  tokenType: 'Bearer',
  expiresIn: 28800,
  user: MOCK_USER,
  tenant: MOCK_TENANT,
};

function makeHttpError(status: number, message: string): AxiosError {
  const headers = new AxiosHeaders();
  const config = { headers, url: '/auth/me' };
  return new AxiosError(message, 'ERR_BAD_REQUEST', config, undefined, {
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

function makeNetworkError(): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError('Network Error', 'ERR_NETWORK', { headers, url: '/auth/me' });
}

describe('useAuthStore', () => {
  beforeEach(() => {
    clearStoredToken();
    useTenantStore.getState().clearTenantContext();
    useAuthStore.setState({
      token: null,
      user: null,
      tenant: null,
      tenants: [],
      isAuthenticated: false,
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

  it('inicia sesión, guarda el token, recupera empresas de GET /auth/tenants y sincroniza tenantStore', async () => {
    vi.mocked(authService.login).mockResolvedValueOnce({
      status: 'success',
      data: MOCK_AUTH_DATA,
      message: 'Inicio de sesión exitoso',
    });
    vi.mocked(authService.getUserTenants).mockResolvedValueOnce({
      status: 'success',
      data: MOCK_MEMBERSHIPS,
      message: 'Empresas obtenidas',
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
    expect(useAuthStore.getState().tenants).toEqual(MOCK_MEMBERSHIPS);
    expect(useTenantStore.getState().currentTenant).toEqual(MOCK_TENANT);
    expect(useTenantStore.getState().currentUser).toEqual(MOCK_USER);
    expect(useTenantStore.getState().tenants).toEqual(MOCK_MEMBERSHIPS);
  });

  it('cierra sesión llamando a POST /auth/logout y limpiando token, authStore y tenantStore', async () => {
    setStoredToken('signed.jwt.token');
    useAuthStore.setState({
      token: 'signed.jwt.token',
      user: MOCK_USER,
      tenant: MOCK_TENANT,
      tenants: MOCK_MEMBERSHIPS,
      isAuthenticated: true,
    });
    useTenantStore.getState().setCurrentTenant(MOCK_TENANT);
    useTenantStore.getState().setCurrentUser(MOCK_USER);
    useTenantStore.getState().setTenants(MOCK_MEMBERSHIPS);
    vi.mocked(authService.logout).mockResolvedValueOnce({
      status: 'success',
      data: null,
      message: 'Sesión cerrada en el cliente.',
    });

    await useAuthStore.getState().logout('Sesión cerrada');

    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(getStoredToken()).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().tenant).toBeNull();
    expect(useAuthStore.getState().tenants).toEqual([]);
    expect(useAuthStore.getState().sessionMessage).toBe('Sesión cerrada');
    expect(useTenantStore.getState().currentTenant).toBeNull();
    expect(useTenantStore.getState().currentUser).toBeNull();
    expect(useTenantStore.getState().tenants).toEqual([]);
  });

  it('limpia la sesión local sin recursión aunque POST /auth/logout responda 401', async () => {
    setStoredToken('expired.jwt.token');
    useAuthStore.setState({
      token: 'expired.jwt.token',
      user: MOCK_USER,
      tenant: MOCK_TENANT,
      isAuthenticated: true,
    });
    vi.mocked(authService.logout).mockRejectedValueOnce(
      makeHttpError(401, 'Sesión inválida o expirada'),
    );

    await useAuthStore.getState().logout();

    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(getStoredToken()).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().isLoggingOut).toBe(false);
  });

  it('hidrata la sesión recuperando usuario, tenant activo y listado de empresas desde GET /auth/tenants', async () => {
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
    vi.mocked(authService.getUserTenants).mockResolvedValueOnce({
      status: 'success',
      data: MOCK_MEMBERSHIPS,
      message: 'Empresas obtenidas',
    });

    await useAuthStore.getState().hydrateSession();

    expect(authService.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(authService.getCurrentTenant).toHaveBeenCalledTimes(1);
    expect(authService.getUserTenants).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().isInitializing).toBe(false);
    expect(useAuthStore.getState().hydrationError).toBeNull();
    expect(useAuthStore.getState().user).toEqual(MOCK_USER);
    expect(useAuthStore.getState().tenant).toEqual(MOCK_TENANT);
    expect(useAuthStore.getState().tenants).toEqual(MOCK_MEMBERSHIPS);
    expect(useTenantStore.getState().tenants).toEqual(MOCK_MEMBERSHIPS);
  });

  it('invalida y borra el token si el backend responde 401 durante hydrateSession', async () => {
    setStoredToken('expired.jwt.token');
    const unauthorized = makeHttpError(401, 'Sesión inválida o expirada');
    vi.mocked(authService.getCurrentUser).mockRejectedValueOnce(unauthorized);
    vi.mocked(authService.getCurrentTenant).mockRejectedValueOnce(unauthorized);
    vi.mocked(authService.getUserTenants).mockRejectedValueOnce(unauthorized);

    await useAuthStore.getState().hydrateSession();

    expect(getStoredToken()).toBeNull();
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().isInitializing).toBe(false);
    expect(useAuthStore.getState().hydrationError).toBeNull();
    expect(useAuthStore.getState().sessionMessage).toContain('expiró');
  });

  it('invalida y borra el token si el backend responde 403 (sin acceso al tenant) durante hydrateSession', async () => {
    setStoredToken('revoked.jwt.token');
    const forbidden = makeHttpError(403, 'No tienes acceso a este tenant');
    vi.mocked(authService.getCurrentUser).mockRejectedValueOnce(forbidden);
    vi.mocked(authService.getCurrentTenant).mockRejectedValueOnce(forbidden);
    vi.mocked(authService.getUserTenants).mockRejectedValueOnce(forbidden);

    await useAuthStore.getState().hydrateSession();

    expect(getStoredToken()).toBeNull();
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().sessionMessage).toContain('expiró');
  });

  it('preserva el token ante error de red y recupera la sesión al reintentar hydrateSession', async () => {
    setStoredToken('valid.persisted.token');
    const networkErr = makeNetworkError();
    vi.mocked(authService.getCurrentUser).mockRejectedValueOnce(networkErr);
    vi.mocked(authService.getCurrentTenant).mockRejectedValueOnce(networkErr);
    vi.mocked(authService.getUserTenants).mockRejectedValueOnce(networkErr);

    await useAuthStore.getState().hydrateSession();

    // No debe destruir el token almacenado
    expect(getStoredToken()).toBe('valid.persisted.token');
    expect(useAuthStore.getState().token).toBe('valid.persisted.token');
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().isInitializing).toBe(false);
    expect(useAuthStore.getState().hydrationError).toContain('No se pudo conectar');

    // Al volver el servidor y reintentar, recupera la sesión completa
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
    vi.mocked(authService.getUserTenants).mockResolvedValueOnce({
      status: 'success',
      data: MOCK_MEMBERSHIPS,
      message: 'Empresas obtenidas',
    });

    await useAuthStore.getState().hydrateSession();

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().hydrationError).toBeNull();
    expect(useAuthStore.getState().tenant).toEqual(MOCK_TENANT);
    expect(useAuthStore.getState().tenants).toEqual(MOCK_MEMBERSHIPS);
  });

  it('preserva el token almacenado ante una respuesta 5xx durante hydrateSession', async () => {
    setStoredToken('valid.persisted.token');
    const serverErr = makeHttpError(503, 'Servicio temporalmente no disponible');
    vi.mocked(authService.getCurrentUser).mockRejectedValueOnce(serverErr);
    vi.mocked(authService.getCurrentTenant).mockRejectedValueOnce(serverErr);
    vi.mocked(authService.getUserTenants).mockRejectedValueOnce(serverErr);

    await useAuthStore.getState().hydrateSession();

    expect(getStoredToken()).toBe('valid.persisted.token');
    expect(useAuthStore.getState().token).toBe('valid.persisted.token');
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().hydrationError).toBe('Servicio temporalmente no disponible');
  });

  it('permite recuperar y refrescar el contexto de tenant y las membresías activas', async () => {
    useAuthStore.setState({
      token: 'signed.jwt.token',
      user: MOCK_USER,
      tenant: MOCK_TENANT,
      isAuthenticated: true,
    });
    const updatedTenant: Tenant = { ...MOCK_TENANT, name: 'Corporación Andina Actualizada' };
    vi.mocked(authService.getCurrentTenant).mockResolvedValueOnce({
      status: 'success',
      data: updatedTenant,
      message: 'Empresa obtenida',
    });
    vi.mocked(authService.getUserTenants).mockResolvedValueOnce({
      status: 'success',
      data: MOCK_MEMBERSHIPS,
      message: 'Empresas obtenidas',
    });

    await useAuthStore.getState().refreshTenant();

    expect(useAuthStore.getState().tenant?.name).toBe('Corporación Andina Actualizada');
    expect(useAuthStore.getState().tenants).toEqual(MOCK_MEMBERSHIPS);
    expect(useTenantStore.getState().currentTenant?.name).toBe('Corporación Andina Actualizada');
    expect(useTenantStore.getState().tenants).toEqual(MOCK_MEMBERSHIPS);
  });
});
