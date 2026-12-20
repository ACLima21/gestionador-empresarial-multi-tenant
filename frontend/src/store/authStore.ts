import { create } from 'zustand';
import { configureApiAuth } from '../services/api';
import { authService } from '../services/authService';
import type { LoginPayload, RegisterPayload, Tenant, User } from '../types';
import { parseApiError } from '../utils/apiError';
import {
  applyTenantTheme,
  clearStoredToken,
  getStoredToken,
  resetTenantTheme,
  setStoredToken,
} from '../utils/authStorage';
import { useTenantStore } from './tenantStore';

export interface AuthState {
  token: string | null;
  user: User | null;
  tenant: Tenant | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isLoading: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  requiresTenantSelection: boolean;
  sessionMessage: string | null;
  login: (payload: LoginPayload) => Promise<boolean>;
  register: (payload: RegisterPayload) => Promise<boolean>;
  hydrateSession: () => Promise<void>;
  refreshTenant: () => Promise<void>;
  logout: (reason?: string) => Promise<void>;
  clearError: () => void;
  clearSessionMessage: () => void;
}

function syncTenantContext(user: User | null, tenant: Tenant | null): void {
  const tenantStore = useTenantStore.getState();
  tenantStore.setCurrentUser(user);
  tenantStore.setCurrentTenant(tenant);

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
  isAuthenticated: false,
  isInitializing: true,
  isLoading: false,
  error: null,
  fieldErrors: {},
  requiresTenantSelection: false,
  sessionMessage: null,

  login: async (payload) => {
    set({
      isLoading: true,
      error: null,
      fieldErrors: {},
      requiresTenantSelection: false,
      sessionMessage: null,
    });

    try {
      const response = await authService.login(payload);
      const { token, user, tenant } = response.data;

      setStoredToken(token);
      syncTenantContext(user, tenant);

      set({
        token,
        user,
        tenant,
        isAuthenticated: true,
        isInitializing: false,
        isLoading: false,
        error: null,
        fieldErrors: {},
        requiresTenantSelection: false,
      });

      return true;
    } catch (err) {
      const parsed = parseApiError(err);
      set({
        isLoading: false,
        error: parsed.message,
        fieldErrors: parsed.fieldErrors,
        requiresTenantSelection: parsed.requiresTenantSelection,
      });
      return false;
    }
  },

  register: async (payload) => {
    set({
      isLoading: true,
      error: null,
      fieldErrors: {},
      requiresTenantSelection: false,
      sessionMessage: null,
    });

    try {
      const response = await authService.register(payload);
      const { token, user, tenant } = response.data;

      setStoredToken(token);
      syncTenantContext(user, tenant);

      set({
        token,
        user,
        tenant,
        isAuthenticated: true,
        isInitializing: false,
        isLoading: false,
        error: null,
        fieldErrors: {},
        requiresTenantSelection: false,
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
      syncTenantContext(null, null);
      set({
        token: null,
        user: null,
        tenant: null,
        isAuthenticated: false,
        isInitializing: false,
      });
      return;
    }

    set({
      token: storedToken,
      isInitializing: true,
    });

    try {
      const [userRes, tenantRes] = await Promise.all([
        authService.getCurrentUser(),
        authService.getCurrentTenant(),
      ]);

      const user = userRes.data;
      const tenant = tenantRes.data;

      syncTenantContext(user, tenant);
      set({
        token: storedToken,
        user,
        tenant,
        isAuthenticated: true,
        isInitializing: false,
        error: null,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      const isInvalidSession = parsed.isUnauthorized || parsed.isForbidden;

      if (isInvalidSession) {
        clearStoredToken();
        syncTenantContext(null, null);
        set({
          token: null,
          user: null,
          tenant: null,
          isAuthenticated: false,
          isInitializing: false,
          sessionMessage: 'Tu sesión expiró o dejó de ser válida. Inicia sesión nuevamente.',
        });
        return;
      }

      // Error transitorio de red o servidor (5xx): conservamos el token local
      set({
        token: storedToken,
        isInitializing: false,
        error: parsed.message,
      });
    }
  },

  refreshTenant: async () => {
    if (!get().isAuthenticated) {
      return;
    }

    try {
      const tenantRes = await authService.getCurrentTenant();
      const tenant = tenantRes.data;
      const user = get().user;
      syncTenantContext(user, tenant);
      set({ tenant });
    } catch {
      // Si el token venció, el interceptor 401 limpiará la sesión automáticamente.
    }
  },

  logout: async (reason) => {
    try {
      await authService.logout();
    } catch {
      // Incluso si el endpoint falla o no está disponible, se limpia la sesión local
    } finally {
      clearStoredToken();
      syncTenantContext(null, null);
      set({
        token: null,
        user: null,
        tenant: null,
        isAuthenticated: false,
        isInitializing: false,
        isLoading: false,
        error: null,
        fieldErrors: {},
        requiresTenantSelection: false,
        sessionMessage: reason ?? null,
      });
    }
  },

  clearError: () =>
    set({
      error: null,
      fieldErrors: {},
      requiresTenantSelection: false,
    }),

  clearSessionMessage: () => set({ sessionMessage: null }),
}));

// Conecta el cliente HTTP Axios con el store de sesión sin ciclos de importación
configureApiAuth({
  getToken: () => useAuthStore.getState().token,
  getTenantId: () => useAuthStore.getState().tenant?.id ?? null,
  onUnauthorized: (reason) => {
    void useAuthStore.getState().logout(reason);
  },
});