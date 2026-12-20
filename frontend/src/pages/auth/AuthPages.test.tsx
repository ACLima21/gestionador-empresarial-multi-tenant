import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';
import { useAuthStore } from '../../store/authStore';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('AuthPages (interacción y validaciones)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      token: null,
      user: null,
      tenant: null,
      isAuthenticated: false,
      isInitializing: false,
      isLoading: false,
      error: null,
      fieldErrors: {},
      requiresTenantSelection: false,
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

    it('muestra el mensaje de error de red o respuesta inesperada del store', () => {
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
    it('auto-genera el subdominio al escribir el nombre de la empresa', () => {
      render(
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>,
      );

      const companyInput = screen.getByLabelText('Nombre de la Empresa');
      const subdomainInput = screen.getByLabelText('Subdominio (Tenant)');

      fireEvent.change(companyInput, { target: { value: 'Corporación Andina S.A.' } });
      expect(subdomainInput).toHaveValue('corporacion-andina-s-a');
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
        target: { value: 'Gabriel Paredes' },
      });
      fireEvent.change(screen.getByLabelText('Correo Electrónico'), {
        target: { value: 'gabriel@andina.com' },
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