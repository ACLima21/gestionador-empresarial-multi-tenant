import axios from 'axios';
import type { AxiosError, InternalAxiosRequestConfig } from 'axios';

export interface ApiAuthBridge {
  getToken: () => string | null;
  getTenantId: () => string | null;
  onUnauthorized: (reason: string) => void;
}

/**
 * Rutas excluidas del disparo automático de onUnauthorized ante 401:
 * - /auth/login y /auth/register: un 401 indica credenciales inválidas, no sesión expirada.
 * - /auth/logout: evita recursión si el token ya expiró al cerrar sesión.
 */
const EXCLUDED_401_PATHS = ['/auth/login', '/auth/register', '/auth/logout'];

let authBridge: ApiAuthBridge = {
  getToken: () => null,
  getTenantId: () => null,
  onUnauthorized: () => undefined,
};

export function configureApiAuth(bridge: ApiAuthBridge): void {
  authBridge = bridge;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

function isExcluded401Request(url?: string): boolean {
  if (!url) {
    return false;
  }
  return EXCLUDED_401_PATHS.some((path) => url.includes(path));
}

// Interceptor de solicitud: adjunta JWT y X-Tenant-ID (únicamente como contexto de empresa)
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = authBridge.getToken();
  const tenantId = authBridge.getTenantId();

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);

    if (tenantId) {
      config.headers.set('X-Tenant-ID', tenantId);
    }
  }

  return config;
});

// Interceptor de respuesta: invalida la sesión local si el backend rechaza el token con 401
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url;

    if (status === 401 && !isExcluded401Request(requestUrl) && authBridge.getToken()) {
      authBridge.onUnauthorized('Tu sesión ha expirado o no es válida. Inicia sesión nuevamente.');
    }

    return Promise.reject(error);
  },
);

export default api;
