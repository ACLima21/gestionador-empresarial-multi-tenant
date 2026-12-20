import api from './api';
import type {
  ApiResponse,
  AuthResponseData,
  HealthStatus,
  LoginPayload,
  PublicBranding,
  RegisterPayload,
  Tenant,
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

  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },
};