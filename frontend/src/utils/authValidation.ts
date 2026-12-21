import type { LoginPayload, RegisterPayload } from '../types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBDOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const RESERVED_SUBDOMAINS = new Set(['www', 'api', 'admin', 'app', 'static', 'mail']);

export function slugifySubdomain(companyName: string): string {
  return companyName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/g, '');
}

export function validateLoginForm(
  payload: LoginPayload,
  requiresTenantSelection: boolean,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedEmail = payload.email.trim();

  if (!trimmedEmail) {
    errors.email = 'El correo electrónico es obligatorio.';
  } else if (trimmedEmail.length > 254 || !EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }

  if (!payload.password) {
    errors.password = 'La contraseña es obligatoria.';
  }

  if (requiresTenantSelection && !payload.tenantId?.trim()) {
    errors.tenantId = 'Debes seleccionar una empresa para continuar.';
  }

  return errors;
}

export function validateRegisterForm(
  payload: RegisterPayload,
  confirmPassword: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const companyName = payload.companyName.trim();
  const normalizedSubdomain = payload.subdomain.trim().toLowerCase();
  const fullName = payload.fullName.trim();
  const email = payload.email.trim();

  if (!companyName) {
    errors.companyName = 'El nombre de la empresa es obligatorio.';
  } else if (companyName.length < 2 || companyName.length > 120) {
    errors.companyName = 'El nombre de la empresa debe tener entre 2 y 120 caracteres.';
  }

  if (!normalizedSubdomain) {
    errors.subdomain = 'El subdominio de la empresa es obligatorio.';
  } else if (
    !SUBDOMAIN_REGEX.test(normalizedSubdomain) ||
    RESERVED_SUBDOMAINS.has(normalizedSubdomain)
  ) {
    errors.subdomain =
      '3 a 30 caracteres: minúsculas, números y guiones medios (no reservado).';
  }

  if (!fullName) {
    errors.fullName = 'El nombre completo del administrador es obligatorio.';
  } else if (fullName.length < 3 || fullName.length > 120) {
    errors.fullName = 'Ingresa tu nombre completo (entre 3 y 120 caracteres).';
  }

  if (!email) {
    errors.email = 'El correo electrónico es obligatorio.';
  } else if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }

  if (!payload.password) {
    errors.password = 'La contraseña es obligatoria.';
  } else if (payload.password.length < 8 || payload.password.length > 128) {
    errors.password = 'La contraseña debe tener entre 8 y 128 caracteres.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirma tu contraseña.';
  } else if (payload.password !== confirmPassword) {
    errors.confirmPassword = 'Las contraseñas no coinciden.';
  }

  return errors;
}
