import axios from 'axios';
import type { ApiErrorResponse, FieldError, TenantSummary } from '../types';

export interface ParsedApiError {
  message: string;
  code: number | null;
  fieldErrors: Record<string, string>;
  rawFieldErrors: FieldError[];
  tenantOptions: TenantSummary[];
  isUnauthorized: boolean;
  isForbidden: boolean;
  isAuthError: boolean;
  isServerError: boolean;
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

function isTenantSummary(value: unknown): value is TenantSummary {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.subdomain === 'string' &&
    typeof candidate.role === 'string'
  );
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
        tenantOptions: [],
        isUnauthorized: false,
        isForbidden: false,
        isAuthError: false,
        isServerError: false,
        isNetworkError: true,
        requiresTenantSelection: false,
      };
    }

    const status = error.response.status;
    const isUnauthorized = status === 401;
    const isForbidden = status === 403;
    const isAuthError = isUnauthorized || isForbidden;
    const isServerError = status >= 500 && status < 600;
    const responseData: unknown = error.response.data;

    if (isApiErrorBody(responseData)) {
      const rawFieldErrors = Array.isArray(responseData.data)
        ? responseData.data.filter(isFieldError)
        : [];
      const tenantOptions = Array.isArray(responseData.data)
        ? responseData.data.filter(isTenantSummary)
        : [];
      const fieldErrors: Record<string, string> = {};

      for (const item of rawFieldErrors) {
        if (!fieldErrors[item.field]) {
          fieldErrors[item.field] = item.message;
        }
      }

      const requiresTenantSelection =
        status === 400 &&
        (tenantOptions.length > 0 || responseData.message.toLowerCase().includes('tenantid'));

      return {
        message: responseData.message,
        code: responseData.code,
        fieldErrors,
        rawFieldErrors,
        tenantOptions,
        isUnauthorized,
        isForbidden,
        isAuthError,
        isServerError,
        isNetworkError: false,
        requiresTenantSelection,
      };
    }

    return {
      message: isServerError
        ? `El servidor no está disponible temporalmente (HTTP ${status}). Intenta nuevamente.`
        : `Error en la solicitud (HTTP ${status}). Intenta nuevamente.`,
      code: status,
      fieldErrors: {},
      rawFieldErrors: [],
      tenantOptions: [],
      isUnauthorized,
      isForbidden,
      isAuthError,
      isServerError,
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
      tenantOptions: [],
      isUnauthorized: false,
      isForbidden: false,
      isAuthError: false,
      isServerError: false,
      isNetworkError: false,
      requiresTenantSelection: false,
    };
  }

  return {
    message: 'Ocurrió un error inesperado.',
    code: null,
    fieldErrors: {},
    rawFieldErrors: [],
    tenantOptions: [],
    isUnauthorized: false,
    isForbidden: false,
    isAuthError: false,
    isServerError: false,
    isNetworkError: false,
    requiresTenantSelection: false,
  };
}
