import api from './api';
import type { ApiResponse, Tenant, UpdateTenantPayload } from '../types';

export const tenantsService = {
  async getCurrent(): Promise<ApiResponse<Tenant>> {
    const response = await api.get<ApiResponse<Tenant>>('/tenants/me');
    return response.data;
  },

  async updateCurrent(payload: UpdateTenantPayload): Promise<ApiResponse<Tenant>> {
    const response = await api.patch<ApiResponse<Tenant>>('/tenants/me', payload);
    return response.data;
  },
};
