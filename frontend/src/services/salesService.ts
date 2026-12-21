import api from './api';
import type {
  ApiResponse,
  CreateSalePayload,
  PaginatedResponse,
  SaleDetail,
  SaleListQuery,
  SalesKpi,
  SaleSummary,
} from '../types';

export const salesService = {
  async list(query: SaleListQuery = {}): Promise<ApiResponse<PaginatedResponse<SaleSummary>>> {
    const params: Record<string, string | number> = {};
    if (query.page) params.page = query.page;
    if (query.perPage) params.perPage = query.perPage;
    if (query.status) params.status = query.status;
    if (query.customerId) params.customerId = query.customerId;

    const response = await api.get<ApiResponse<PaginatedResponse<SaleSummary>>>('/sales', {
      params,
    });
    return response.data;
  },

  async getSummary(): Promise<ApiResponse<SalesKpi>> {
    const response = await api.get<ApiResponse<SalesKpi>>('/sales/summary');
    return response.data;
  },

  async getById(id: string): Promise<ApiResponse<SaleDetail>> {
    const response = await api.get<ApiResponse<SaleDetail>>(`/sales/${id}`);
    return response.data;
  },

  async create(payload: CreateSalePayload): Promise<ApiResponse<SaleDetail>> {
    const body: CreateSalePayload = {
      items: payload.items,
      ...(payload.customerId ? { customerId: payload.customerId } : {}),
      ...(payload.notes?.trim() ? { notes: payload.notes.trim() } : {}),
    };
    const response = await api.post<ApiResponse<SaleDetail>>('/sales', body);
    return response.data;
  },

  async cancel(id: string): Promise<ApiResponse<SaleDetail>> {
    const response = await api.post<ApiResponse<SaleDetail>>(`/sales/${id}/cancel`);
    return response.data;
  },
};
