import axios from 'axios';
import type { ApiErrorResponse, FieldError } from '../types';

export interface ParsedApiError {
  message: string;
  code: number | null;
  fieldErrors: Record<string, string>;
  rawFieldErrors: FieldError[];
  isUnauthorized: boolean;
  isForbidden: boolean;
  isNetworkError: boolean;
  requiresTenantSelection: boolean;
}

function isFieldError(value: unknown): value is FieldError {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return typeof candidate.field === 'string' && typeof candidate.message === 'string';
}

function isApiErrorBody(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    candidate.status === 'error' &&
    typeof candidate.message === 'string' &&
    typeof candidate.code === 'number'
  );
}

export function parseApiError(error: unknown): ParsedApiError {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return {
        message: 'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.',
        code: null,
        fieldErrors: {},
        rawFieldErrors: [],
        isUnauthorized: false,
        isForbidden: false,
        isNetworkError: true,
        requiresTenantSelection: false,
      };
    }

    const status = error.response.status;
    const responseData: unknown = error.response.data;

    if (isApiErrorBody(responseData)) {
      const rawFieldErrors = Array.isArray(responseData.data)
        ? responseData.data.filter(isFieldError)
        : [];
      const fieldErrors: Record<string, string> = {};

      for (const item of rawFieldErrors) {
        if (!fieldErrors[item.field]) {
          fieldErrors[item.field] = item.message;
        }
      }

      const hasTenantFieldError = Boolean(fieldErrors.tenantId);

      return {
        message: responseData.message,
        code: responseData.code,
        fieldErrors,
        rawFieldErrors,
        isUnauthorized: status === 401,
        isForbidden: status === 403,
        isNetworkError: false,
        requiresTenantSelection: status === 400 && hasTenantFieldError,
      };
    }

    return {
      message: `Error en la solicitud (HTTP ${status}). Intenta nuevamente.`,
      code: status,
      fieldErrors: {},
      rawFieldErrors: [],
      isUnauthorized: status === 401,
      isForbidden: status === 403,
      isNetworkError: false,
      requiresTenantSelection: false,
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      code: null,
      fieldErrors: {},
      rawFieldErrors: [],
      isUnauthorized: false,
      isForbidden: false,
      isNetworkError: false,
      requiresTenantSelection: false,
    };
  }

  return {
    message: 'Ocurrió un error inesperado.',
    code: null,
    fieldErrors: {},
    rawFieldErrors: [],
    isUnauthorized: false,
    isForbidden: false,
    isNetworkError: false,
    requiresTenantSelection: false,
  };
}