import api from './api';
import type {
  ApiResponse,
  CreateMovementPayload,
  InventoryMovement,
  MovementListQuery,
  PaginatedResponse,
} from '../types';

export const inventoryService = {
  async listMovements(
    query: MovementListQuery = {},
  ): Promise<ApiResponse<PaginatedResponse<InventoryMovement>>> {
    const params: Record<string, string | number> = {};
    if (query.page) params.page = query.page;
    if (query.perPage) params.perPage = query.perPage;
    if (query.productId) params.productId = query.productId;
    if (query.movementType) params.movementType = query.movementType;

    const response = await api.get<ApiResponse<PaginatedResponse<InventoryMovement>>>(
      '/inventory/movements',
      { params },
    );
    return response.data;
  },

  async createMovement(payload: CreateMovementPayload): Promise<ApiResponse<InventoryMovement>> {
    const body: CreateMovementPayload = {
      productId: payload.productId,
      movementType: payload.movementType,
      quantity: payload.quantity,
      ...(payload.reason?.trim() ? { reason: payload.reason.trim() } : {}),
    };
    const response = await api.post<ApiResponse<InventoryMovement>>('/inventory/movements', body);
    return response.data;
  },
};
