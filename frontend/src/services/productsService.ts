import api from './api';
import type {
  ApiResponse,
  CreateProductPayload,
  PaginatedResponse,
  Product,
  ProductListQuery,
  UpdateProductPayload,
} from '../types';

export const productsService = {
  async list(query: ProductListQuery = {}): Promise<ApiResponse<PaginatedResponse<Product>>> {
    const params: Record<string, string | number> = {};
    if (query.page) params.page = query.page;
    if (query.perPage) params.perPage = query.perPage;
    if (query.q?.trim()) params.q = query.q.trim();
    if (query.category?.trim()) params.category = query.category.trim();

    const response = await api.get<ApiResponse<PaginatedResponse<Product>>>('/products', {
      params,
    });
    return response.data;
  },

  async getById(id: string): Promise<ApiResponse<Product>> {
    const response = await api.get<ApiResponse<Product>>(`/products/${id}`);
    return response.data;
  },

  async create(payload: CreateProductPayload): Promise<ApiResponse<Product>> {
    const body: CreateProductPayload = {
      sku: payload.sku.trim(),
      name: payload.name.trim(),
      category: payload.category?.trim() || 'General',
      price: payload.price,
      stock: payload.stock ?? 0,
    };
    const response = await api.post<ApiResponse<Product>>('/products', body);
    return response.data;
  },

  async update(id: string, payload: UpdateProductPayload): Promise<ApiResponse<Product>> {
    const body: UpdateProductPayload = {};
    if (payload.sku !== undefined) body.sku = payload.sku.trim();
    if (payload.name !== undefined) body.name = payload.name.trim();
    if (payload.category !== undefined) body.category = payload.category.trim();
    if (payload.price !== undefined) body.price = payload.price;
    if (payload.stock !== undefined) body.stock = payload.stock;

    const response = await api.patch<ApiResponse<Product>>(`/products/${id}`, body);
    return response.data;
  },

  async remove(id: string): Promise<ApiResponse<null>> {
    const response = await api.delete<ApiResponse<null>>(`/products/${id}`);
    return response.data;
  },
};
