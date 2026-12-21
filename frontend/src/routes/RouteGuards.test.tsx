import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../store/authStore';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicRoute } from './PublicRoute';

describe('ProtectedRoute y PublicRoute', () => {
  beforeEach(() => {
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

  it('muestra indicador de carga mientras se valida la sesión', () => {
    useAuthStore.setState({ isInitializing: true });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Panel Privado</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/validando sesión/i);
  });

  it('muestra pantalla de recuperación sin expulsar al usuario ante error temporal de red/5xx', () => {
    const hydrateSpy = vi.fn().mockResolvedValue(undefined);
    useAuthStore.setState({
      token: 'valid.persisted.token',
      isAuthenticated: false,
      isInitializing: false,
      hydrationError: 'No se pudo conectar con el servidor.',
      hydrateSession: hydrateSpy,
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/login" element={<div>Pantalla Login</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Panel Privado</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/no se pudo validar tu sesión/i);
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(hydrateSpy).toHaveBeenCalledTimes(1);
  });

  it('redirige a /login cuando un usuario no autenticado intenta entrar a una ruta privada', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/login" element={<div>Pantalla Login</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Panel Privado</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Pantalla Login')).toBeInTheDocument();
  });

  it('permite acceder a rutas privadas cuando el usuario está autenticado', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      token: 'jwt-valid',
      user: {
        id: 'u-1',
        email: 'admin@empresa.com',
        fullName: 'Admin',
        role: 'admin',
        tenantId: 't-1',
      },
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/login" element={<div>Pantalla Login</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Panel Privado</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Panel Privado')).toBeInTheDocument();
  });

  it('redirige al dashboard si un usuario autenticado visita /login', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      token: 'jwt-valid',
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<div>Pantalla Login</div>} />
          </Route>
          <Route path="/dashboard" element={<div>Panel Privado</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Panel Privado')).toBeInTheDocument();
  });
});
