import api from './api';
import type {
  ApiResponse,
  AuthResponseData,
  HealthStatus,
  LoginPayload,
  PublicBranding,
  RegisterPayload,
  Tenant,
  TenantMembership,
  User,
} from '../types';

export const authService = {
  async login(payload: LoginPayload): Promise<ApiResponse<AuthResponseData>> {
    const body: LoginPayload = {
      email: payload.email.trim(),
      password: payload.password,
      ...(payload.tenantId?.trim() ? { tenantId: payload.tenantId.trim() } : {}),
    };
    const response = await api.post<ApiResponse<AuthResponseData>>('/auth/login', body);
    return response.data;
  },

  async register(payload: RegisterPayload): Promise<ApiResponse<AuthResponseData>> {
    const body: RegisterPayload = {
      companyName: payload.companyName.trim(),
      subdomain: payload.subdomain.trim().toLowerCase(),
      fullName: payload.fullName.trim(),
      email: payload.email.trim(),
      password: payload.password,
    };
    const response = await api.post<ApiResponse<AuthResponseData>>('/auth/register', body);
    return response.data;
  },

  async getCurrentUser(): Promise<ApiResponse<User>> {
    const response = await api.get<ApiResponse<User>>('/auth/me');
    return response.data;
  },

  /**
   * GET /api/v1/auth/tenants — lista todas las empresas activas a las que pertenece el usuario.
   */
  async getUserTenants(): Promise<ApiResponse<TenantMembership[]>> {
    const response = await api.get<ApiResponse<TenantMembership[]>>('/auth/tenants');
    return response.data;
  },

  /**
   * POST /api/v1/auth/switch-tenant — cambia de empresa activa emitiendo un nuevo JWT validado.
   */
  async switchTenant(tenantId: string): Promise<ApiResponse<AuthResponseData>> {
    const response = await api.post<ApiResponse<AuthResponseData>>('/auth/switch-tenant', {
      tenantId,
    });
    return response.data;
  },

  /**
   * GET /api/v1/tenants/me — obtiene el detalle completo y settings visuales del tenant activo.
   */
  async getCurrentTenant(): Promise<ApiResponse<Tenant>> {
    const response = await api.get<ApiResponse<Tenant>>('/tenants/me');
    return response.data;
  },

  async getPublicBranding(subdomain: string): Promise<ApiResponse<PublicBranding>> {
    const response = await api.get<ApiResponse<PublicBranding>>('/tenants/branding', {
      params: { subdomain: subdomain.trim().toLowerCase() },
    });
    return response.data;
  },

  async checkHealth(): Promise<ApiResponse<HealthStatus>> {
    const response = await api.get<ApiResponse<HealthStatus>>('/health');
    return response.data;
  },

  /**
   * POST /api/v1/auth/logout — valida el token en el backend y responde 200 con data: null.
   * El interceptor de 401 excluye esta ruta para evitar recursión si el token ya venció.
   */
  async logout(): Promise<ApiResponse<null>> {
    const response = await api.post<ApiResponse<null>>('/auth/logout');
    return response.data;
  },
};
