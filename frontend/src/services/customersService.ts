import api from './api';
import type {
  ApiResponse,
  CreateCustomerPayload,
  Customer,
  CustomerListQuery,
  PaginatedResponse,
  UpdateCustomerPayload,
} from '../types';

export const customersService = {
  async list(query: CustomerListQuery = {}): Promise<ApiResponse<PaginatedResponse<Customer>>> {
    const params: Record<string, string | number> = {};
    if (query.page) params.page = query.page;
    if (query.perPage) params.perPage = query.perPage;
    if (query.q?.trim()) params.q = query.q.trim();

    const response = await api.get<ApiResponse<PaginatedResponse<Customer>>>('/customers', {
      params,
    });
    return response.data;
  },

  async getById(id: string): Promise<ApiResponse<Customer>> {
    const response = await api.get<ApiResponse<Customer>>(`/customers/${id}`);
    return response.data;
  },

  async create(payload: CreateCustomerPayload): Promise<ApiResponse<Customer>> {
    const body: CreateCustomerPayload = {
      name: payload.name.trim(),
      email: payload.email?.trim() ? payload.email.trim() : null,
      phone: payload.phone?.trim() ? payload.phone.trim() : null,
    };
    const response = await api.post<ApiResponse<Customer>>('/customers', body);
    return response.data;
  },

  async update(id: string, payload: UpdateCustomerPayload): Promise<ApiResponse<Customer>> {
    const body: UpdateCustomerPayload = {};
    if (payload.name !== undefined) {
      body.name = payload.name.trim();
    }
    if (payload.email !== undefined) {
      body.email = payload.email?.trim() ? payload.email.trim() : null;
    }
    if (payload.phone !== undefined) {
      body.phone = payload.phone?.trim() ? payload.phone.trim() : null;
    }
    const response = await api.patch<ApiResponse<Customer>>(`/customers/${id}`, body);
    return response.data;
  },

  async remove(id: string): Promise<ApiResponse<null>> {
    const response = await api.delete<ApiResponse<null>>(`/customers/${id}`);
    return response.data;
  },
};
