import { create } from 'zustand';
import { configureApiAuth } from '../services/api';
import { authService } from '../services/authService';
import type {
  LoginPayload,
  RegisterPayload,
  Tenant,
  TenantMembership,
  TenantSummary,
  User,
} from '../types';
import { parseApiError } from '../utils/apiError';
import {
  applyTenantTheme,
  clearStoredToken,
  getStoredToken,
  resetTenantTheme,
  setStoredToken,
} from '../utils/authStorage';
import { useTenantStore } from './tenantStore';

export interface LogoutOptions {
  notifyBackend?: boolean;
}

export interface AuthState {
  token: string | null;
  user: User | null;
  tenant: Tenant | null;
  tenants: TenantMembership[];
  isAuthenticated: boolean;
  isInitializing: boolean;
  isLoading: boolean;
  isLoggingOut: boolean;
  error: string | null;
  hydrationError: string | null;
  fieldErrors: Record<string, string>;
  requiresTenantSelection: boolean;
  tenantOptions: TenantSummary[];
  sessionMessage: string | null;
  login: (payload: LoginPayload) => Promise<boolean>;
  register: (payload: RegisterPayload) => Promise<boolean>;
  hydrateSession: () => Promise<void>;
  fetchUserTenants: () => Promise<TenantMembership[]>;
  switchTenant: (tenantId: string) => Promise<boolean>;
  refreshTenant: () => Promise<void>;
  updateTenantState: (tenant: Tenant) => void;
  logout: (reason?: string, options?: LogoutOptions) => Promise<void>;
  clearError: () => void;
  clearSessionMessage: () => void;
}

function buildFallbackMembership(user: User, tenant: Tenant): TenantMembership {
  return {
    id: tenant.id,
    name: tenant.name,
    subdomain: tenant.subdomain,
    role: user.role,
    current: true,
  };
}

function syncTenantContext(
  user: User | null,
  tenant: Tenant | null,
  tenants: TenantMembership[] = [],
): void {
  const tenantStore = useTenantStore.getState();
  tenantStore.setCurrentUser(user);
  tenantStore.setCurrentTenant(tenant);
  tenantStore.setTenants(tenants);

  if (tenant?.settings) {
    applyTenantTheme(tenant.settings);
  } else {
    resetTenantTheme();
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: getStoredToken(),
  user: null,
  tenant: null,
  tenants: [],
  isAuthenticated: false,
  isInitializing: true,
  isLoading: false,
  isLoggingOut: false,
  error: null,
  hydrationError: null,
  fieldErrors: {},
  requiresTenantSelection: false,
  tenantOptions: [],
  sessionMessage: null,

  login: async (payload) => {
    set({
      isLoading: true,
      error: null,
      hydrationError: null,
      fieldErrors: {},
      requiresTenantSelection: false,
      tenantOptions: [],
      sessionMessage: null,
    });

    try {
      const response = await authService.login(payload);
      const { token, user, tenant } = response.data;
      const fallbackTenants: TenantMembership[] = [buildFallbackMembership(user, tenant)];

      setStoredToken(token);
      syncTenantContext(user, tenant, fallbackTenants);

      set({
        token,
        user,
        tenant,
        tenants: fallbackTenants,
        isAuthenticated: true,
        isInitializing: false,
        isLoading: false,
        error: null,
        hydrationError: null,
        fieldErrors: {},
        requiresTenantSelection: false,
        tenantOptions: [],
      });

      // Enriquece el listado completo de empresas desde GET /auth/tenants si está disponible
      try {
        const tenantsResponse = await authService.getUserTenants();
        if (Array.isArray(tenantsResponse?.data)) {
          syncTenantContext(user, tenant, tenantsResponse.data);
          set({ tenants: tenantsResponse.data });
        }
      } catch {
        // Conserva la membresía activa recibida en /auth/login ante fallo transitorio
      }

      return true;
    } catch (err) {
      const parsed = parseApiError(err);
      set({
        isLoading: false,
        error: parsed.message,
        fieldErrors: parsed.fieldErrors,
        requiresTenantSelection: parsed.requiresTenantSelection,
        tenantOptions: parsed.tenantOptions,
      });
      return false;
    }
  },

  register: async (payload) => {
    set({
      isLoading: true,
      error: null,
      hydrationError: null,
      fieldErrors: {},
      requiresTenantSelection: false,
      tenantOptions: [],
      sessionMessage: null,
    });

    try {
      const response = await authService.register(payload);
      const { token, user, tenant } = response.data;
      const initialTenants: TenantMembership[] = [buildFallbackMembership(user, tenant)];

      setStoredToken(token);
      syncTenantContext(user, tenant, initialTenants);

      set({
        token,
        user,
        tenant,
        tenants: initialTenants,
        isAuthenticated: true,
        isInitializing: false,
        isLoading: false,
        error: null,
        hydrationError: null,
        fieldErrors: {},
        requiresTenantSelection: false,
        tenantOptions: [],
      });

      return true;
    } catch (err) {
      const parsed = parseApiError(err);
      set({
        isLoading: false,
        error: parsed.message,
        fieldErrors: parsed.fieldErrors,
      });
      return false;
    }
  },

  hydrateSession: async () => {
    const storedToken = getStoredToken();

    if (!storedToken) {
      syncTenantContext(null, null, []);
      set({
        token: null,
        user: null,
        tenant: null,
        tenants: [],
        isAuthenticated: false,
        isInitializing: false,
        hydrationError: null,
      });
      return;
    }

    set({
      token: storedToken,
      isInitializing: true,
      hydrationError: null,
    });

    try {
      const [userRes, tenantRes, tenantsRes] = await Promise.all([
        authService.getCurrentUser(),
        authService.getCurrentTenant(),
        authService.getUserTenants(),
      ]);

      const user = userRes.data;
      const tenant = tenantRes.data;
      const tenants = Array.isArray(tenantsRes?.data)
        ? tenantsRes.data
        : [buildFallbackMembership(user, tenant)];

      syncTenantContext(user, tenant, tenants);
      set({
        token: storedToken,
        user,
        tenant,
        tenants,
        isAuthenticated: true,
        isInitializing: false,
        error: null,
        hydrationError: null,
      });
    } catch (err) {
      const parsed = parseApiError(err);

      // Solo destruimos la sesión local cuando el backend rechaza explícitamente la autenticación/autorización (401/403).
      if (parsed.isAuthError) {
        clearStoredToken();
        syncTenantContext(null, null, []);
        set({
          token: null,
          user: null,
          tenant: null,
          tenants: [],
          isAuthenticated: false,
          isInitializing: false,
          hydrationError: null,
          sessionMessage: 'Tu sesión expiró o dejó de ser válida. Inicia sesión nuevamente.',
        });
        return;
      }

      // Ante fallos de red o respuestas 5xx, preservamos el token para permitir reintentar sin destruir la sesión.
      set({
        token: storedToken,
        isAuthenticated: false,
        isInitializing: false,
        hydrationError:
          parsed.isNetworkError || parsed.isServerError
            ? parsed.message
            : 'No se pudo validar tu sesión temporalmente. Intenta nuevamente.',
      });
    }
  },

  fetchUserTenants: async () => {
    if (!get().token) {
      return [];
    }

    const response = await authService.getUserTenants();
    const tenants = response.data;
    const { user, tenant } = get();
    syncTenantContext(user, tenant, tenants);
    set({ tenants });
    return tenants;
  },

  switchTenant: async (tenantId) => {
    if (!get().isAuthenticated || get().tenant?.id === tenantId) {
      return false;
    }

    set({ isLoading: true, error: null });
    try {
      const response = await authService.switchTenant(tenantId);
      const { token, user, tenant } = response.data;
      setStoredToken(token);

      let updatedTenants = get().tenants.map((item) => ({
        ...item,
        current: item.id === tenant.id,
      }));

      set({
        token,
        user,
        tenant,
        tenants: updatedTenants,
        isLoading: false,
      });

      try {
        const listRes = await authService.getUserTenants();
        if (Array.isArray(listRes?.data)) {
          updatedTenants = listRes.data;
        }
      } catch {
        // Conserva la lista actualizada localmente si /auth/tenants falla de forma transitoria
      }

      syncTenantContext(user, tenant, updatedTenants);
      set({ tenants: updatedTenants });
      return true;
    } catch (err) {
      const parsed = parseApiError(err);
      set({ isLoading: false, error: parsed.message });
      return false;
    }
  },

  refreshTenant: async () => {
    if (!get().isAuthenticated) {
      return;
    }

    try {
      const [tenantRes, tenantsRes] = await Promise.all([
        authService.getCurrentTenant(),
        authService.getUserTenants(),
      ]);
      const tenant = tenantRes.data;
      const tenants = tenantsRes.data;
      const user = get().user;
      syncTenantContext(user, tenant, tenants);
      set({ tenant, tenants });
    } catch {
      // Si el token venció, el interceptor 401 limpiará la sesión automáticamente.
    }
  },

  updateTenantState: (tenant) => {
    const { user, tenants } = get();
    const updatedMemberships = tenants.map((item) =>
      item.id === tenant.id
        ? { ...item, name: tenant.name, subdomain: tenant.subdomain }
        : item,
    );
    syncTenantContext(user, tenant, updatedMemberships);
    set({ tenant, tenants: updatedMemberships });
  },

  logout: async (reason, options) => {
    if (get().isLoggingOut) {
      return;
    }

    const currentToken = get().token;
    const shouldNotifyBackend = options?.notifyBackend !== false && Boolean(currentToken);

    set({ isLoggingOut: true });

    try {
      if (shouldNotifyBackend) {
        await authService.logout();
      }
    } catch {
      // Incluso si el backend responde 401 o falla la red, siempre limpiamos la sesión local.
    } finally {
      clearStoredToken();
      syncTenantContext(null, null, []);
      set({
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
        sessionMessage: reason ?? null,
      });
    }
  },

  clearError: () =>
    set({
      error: null,
      fieldErrors: {},
      requiresTenantSelection: false,
      tenantOptions: [],
    }),

  clearSessionMessage: () => set({ sessionMessage: null }),
}));

// Conecta el cliente HTTP Axios con el store de sesión sin ciclos de importación.
// Cuando el interceptor detecta un 401 en una ruta protegida, limpia localmente sin volver a llamar a POST /auth/logout.
configureApiAuth({
  getToken: () => useAuthStore.getState().token,
  getTenantId: () => useAuthStore.getState().tenant?.id ?? null,
  onUnauthorized: (reason) => {
    void useAuthStore.getState().logout(reason, { notifyBackend: false });
  },
});
