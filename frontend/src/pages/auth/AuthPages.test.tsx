import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../store/authStore';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('AuthPages (interacción, validaciones y selector multi-empresa)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      token: null,
      user: null,
      tenant: null,
      tenants: [],
      isAuthenticated: false,
      isInitializing: false,
      isLoading: false,
      isLoggingOut: false,
      error: null,
      hydrationError: null,
      fieldErrors: {},
      requiresTenantSelection: false,
      tenantOptions: [],
      sessionMessage: null,
    });
  });

  describe('LoginPage', () => {
    it('muestra errores de validación local sin llamar a login si el formulario está vacío', async () => {
      const loginSpy = vi.spyOn(useAuthStore.getState(), 'login');

      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      fireEvent.click(screen.getByRole('button', { name: /ingresar al sistema/i }));

      expect(await screen.findByText('El correo electrónico es obligatorio.')).toBeInTheDocument();
      expect(screen.getByText('La contraseña es obligatoria.')).toBeInTheDocument();
      expect(loginSpy).not.toHaveBeenCalled();
    });

    it('permite mostrar y ocultar la contraseña con el botón accesible', () => {
      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      const passwordInput = screen.getByLabelText('Contraseña');
      const toggleButton = screen.getByRole('button', { name: /mostrar contraseña/i });

      expect(passwordInput).toHaveAttribute('type', 'password');
      fireEvent.click(toggleButton);
      expect(passwordInput).toHaveAttribute('type', 'text');
      expect(screen.getByRole('button', { name: /ocultar contraseña/i })).toBeInTheDocument();
    });

    it('muestra estado de carga y deshabilita el botón para evitar envíos duplicados', () => {
      useAuthStore.setState({ isLoading: true });

      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      const submitButton = screen.getByRole('button', { name: /cargando/i });
      expect(submitButton).toBeDisabled();
    });

    it('renderiza selector de empresas cuando el backend devuelve tenantOptions y navega tras login exitoso', async () => {
      const loginMock = vi.fn().mockResolvedValue(true);
      useAuthStore.setState({
        requiresTenantSelection: true,
        tenantOptions: [
          {
            id: '11111111-1111-1111-1111-111111111111',
            name: 'Andina Matriz',
            subdomain: 'andina',
            role: 'admin',
          },
          {
            id: '22222222-2222-2222-2222-222222222222',
            name: 'Pacífico Sur',
            subdomain: 'pacifico',
            role: 'manager',
          },
        ],
        login: loginMock,
      });

      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText('Correo Electrónico'), {
        target: { value: 'admin@andina.com' },
      });
      fireEvent.change(screen.getByLabelText('Contraseña'), {
        target: { value: 'password123' },
      });

      const select = screen.getByLabelText('Empresa (Tenant)');
      fireEvent.change(select, {
        target: { value: '22222222-2222-2222-2222-222222222222' },
      });

      fireEvent.click(screen.getByRole('button', { name: /ingresar al sistema/i }));

      await waitFor(() => {
        expect(loginMock).toHaveBeenCalledWith({
          email: 'admin@andina.com',
          password: 'password123',
          tenantId: '22222222-2222-2222-2222-222222222222',
        });
      });
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });

    it('muestra el mensaje de error de red o respuesta del store', () => {
      useAuthStore.setState({
        error: 'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.',
      });

      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      expect(
        screen.getByText(
          'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.',
        ),
      ).toBeInTheDocument();
    });
  });

  describe('RegisterPage', () => {
    it('auto-genera el subdominio al escribir el nombre de la empresa y respeta edición manual', () => {
      render(
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>,
      );

      const companyInput = screen.getByLabelText('Nombre de la Empresa');
      const subdomainInput = screen.getByLabelText('Subdominio (Tenant)');

      fireEvent.change(companyInput, { target: { value: 'Corporación Andina S.A.' } });
      expect(subdomainInput).toHaveValue('corporacion-andina-s-a');

      fireEvent.change(subdomainInput, { target: { value: 'mi-empresa' } });
      fireEvent.change(companyInput, { target: { value: 'Otro Nombre' } });
      expect(subdomainInput).toHaveValue('mi-empresa');
    });

    it('valida que las contraseñas coincidan antes de enviar', async () => {
      const registerSpy = vi.spyOn(useAuthStore.getState(), 'register');

      render(
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText('Nombre de la Empresa'), {
        target: { value: 'Andina Corp' },
      });
      fireEvent.change(screen.getByLabelText('Nombre Completo (Administrador)'), {
        target: { value: 'Héctor Robles' },
      });
      fireEvent.change(screen.getByLabelText('Correo Electrónico'), {
        target: { value: 'hector@andina.com' },
      });
      fireEvent.change(screen.getByLabelText('Contraseña'), {
        target: { value: 'password123' },
      });
      fireEvent.change(screen.getByLabelText('Confirmar Contraseña'), {
        target: { value: 'clave-distinta' },
      });

      fireEvent.click(screen.getByRole('button', { name: /crear empresa e ingresar/i }));

      await waitFor(() => {
        expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument();
      });
      expect(registerSpy).not.toHaveBeenCalled();
    });
  });
});
