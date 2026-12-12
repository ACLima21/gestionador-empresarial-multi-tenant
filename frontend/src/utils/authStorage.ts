import type { TenantSettings } from '../types';

const AUTH_TOKEN_STORAGE_KEY = 'mt_auth_token';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignorar errores de cuota o modo privado restringido
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignorar errores de acceso a almacenamiento
  }
}

export function applyTenantTheme(settings?: TenantSettings | null): void {
  if (typeof document === 'undefined' || !settings?.branding) {
    return;
  }

  const root = document.documentElement;
  const { primaryColor, secondaryColor } = settings.branding;

  if (HEX_COLOR_REGEX.test(primaryColor)) {
    root.style.setProperty('--color-primary', primaryColor);
  }

  if (HEX_COLOR_REGEX.test(secondaryColor)) {
    root.style.setProperty('--color-secondary', secondaryColor);
  }
}

export function resetTenantTheme(): void {
  if (typeof document === 'undefined') {
    return;
  }

  const root = document.documentElement;
  root.style.removeProperty('--color-primary');
  root.style.removeProperty('--color-secondary');
}
