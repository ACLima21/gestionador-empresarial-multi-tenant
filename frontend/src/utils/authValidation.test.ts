import { describe, expect, it } from 'vitest';
import {
  slugifySubdomain,
  validateLoginForm,
  validateRegisterForm,
} from './authValidation';

describe('authValidation', () => {
  it('genera un subdominio limpio limitado a 30 caracteres', () => {
    expect(slugifySubdomain('Corporación Andina S.A.')).toBe('corporacion-andina-s-a');
    expect(slugifySubdomain('Empresa Con Un Nombre Demasiado Largo Para Subdominio').length).toBeLessThanOrEqual(
      30,
    );
  });

  it('valida campos obligatorios y formato de correo en login', () => {
    const errors = validateLoginForm({ email: 'correo-invalido', password: '' }, false);
    expect(errors.email).toBeDefined();
    expect(errors.password).toBeDefined();
  });

  it('exige tenantId en login cuando requiresTenantSelection es true', () => {
    const errors = validateLoginForm(
      { email: 'admin@empresa.com', password: 'password123' },
      true,
    );
    expect(errors.tenantId).toBeDefined();
  });

  it('rechaza subdominios reservados y límites fuera del contrato backend', () => {
    const errors = validateRegisterForm(
      {
        companyName: 'A'.repeat(121),
        subdomain: 'admin',
        fullName: 'Gabriel Paredes',
        email: 'gabriel@andina.com',
        password: 'password123',
      },
      'password123',
    );
    expect(errors.companyName).toBeDefined();
    expect(errors.subdomain).toBeDefined();
  });

  it('valida registro completo y coincidencia de contraseñas', () => {
    const errors = validateRegisterForm(
      {
        companyName: 'Andina Corp',
        subdomain: 'andina-corp',
        fullName: 'Gabriel Paredes',
        email: 'gabriel@andina.com',
        password: 'password123',
      },
      'otra-clave',
    );
    expect(errors.confirmPassword).toBe('Las contraseñas no coinciden.');
    expect(Object.keys(errors)).toHaveLength(1);
  });
});
