import type { LoginPayload, RegisterPayload } from '../types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBDOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$/;

export function slugifySubdomain(companyName: string): string {
  return companyName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

export function validateLoginForm(
  payload: LoginPayload,
  requiresTenantSelection: boolean,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!payload.email.trim()) {
    errors.email = 'El correo electrónico es obligatorio.';
  } else if (!EMAIL_REGEX.test(payload.email.trim())) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }

  if (!payload.password) {
    errors.password = 'La contraseña es obligatoria.';
  }

  if (requiresTenantSelection && !payload.tenantId?.trim()) {
    errors.tenantId = 'Debes ingresar el ID de la empresa para continuar.';
  }

  return errors;
}

export function validateRegisterForm(
  payload: RegisterPayload,
  confirmPassword: string,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!payload.companyName.trim()) {
    errors.companyName = 'El nombre de la empresa es obligatorio.';
  } else if (payload.companyName.trim().length < 2) {
    errors.companyName = 'El nombre de la empresa debe tener al menos 2 caracteres.';
  }

  const normalizedSubdomain = payload.subdomain.trim().toLowerCase();
  if (!normalizedSubdomain) {
    errors.subdomain = 'El subdominio de la empresa es obligatorio.';
  } else if (!SUBDOMAIN_REGEX.test(normalizedSubdomain)) {
    errors.subdomain =
      'Usa entre 3 y 50 caracteres en minúsculas, números o guiones medios (sin espacios ni símbolos).';
  }

  if (!payload.fullName.trim()) {
    errors.fullName = 'El nombre completo del administrador es obligatorio.';
  } else if (payload.fullName.trim().length < 3) {
    errors.fullName = 'Ingresa tu nombre y apellido completo.';
  }

  if (!payload.email.trim()) {
    errors.email = 'El correo electrónico es obligatorio.';
  } else if (!EMAIL_REGEX.test(payload.email.trim())) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }

  if (!payload.password) {
    errors.password = 'La contraseña es obligatoria.';
  } else if (payload.password.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirma tu contraseña.';
  } else if (payload.password !== confirmPassword) {
    errors.confirmPassword = 'Las contraseñas no coinciden.';
  }

  return errors;
}