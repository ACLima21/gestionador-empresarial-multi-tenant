import api from './api';
import type {
  ApiResponse,
  ChangeRolePayload,
  CreateUserPayload,
  PaginatedResponse,
  User,
} from '../types';

export interface UserListQuery {
  page?: number;
  perPage?: number;
}

export const usersService = {
  async list(query: UserListQuery = {}): Promise<ApiResponse<PaginatedResponse<User>>> {
    const params: Record<string, number> = {};
    if (query.page) params.page = query.page;
    if (query.perPage) params.perPage = query.perPage;

    const response = await api.get<ApiResponse<PaginatedResponse<User>>>('/users', { params });
    return response.data;
  },

  async create(payload: CreateUserPayload): Promise<ApiResponse<User>> {
    const body: CreateUserPayload = {
      email: payload.email.trim().toLowerCase(),
      fullName: payload.fullName.trim(),
      password: payload.password,
      role: payload.role,
    };
    const response = await api.post<ApiResponse<User>>('/users', body);
    return response.data;
  },

  async changeRole(id: string, payload: ChangeRolePayload): Promise<ApiResponse<User>> {
    const response = await api.patch<ApiResponse<User>>(`/users/${id}`, payload);
    return response.data;
  },

  async remove(id: string): Promise<ApiResponse<null>> {
    const response = await api.delete<ApiResponse<null>>(`/users/${id}`);
    return response.data;
  },
};
