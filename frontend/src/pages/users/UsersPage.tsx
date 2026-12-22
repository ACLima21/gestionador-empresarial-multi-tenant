import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Lock, Mail, Plus, ShieldCheck, Trash2, User as UserIcon } from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState } from '../../components/feedback/EmptyState';
import { Pagination } from '../../components/shared/Pagination';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { usersService } from '../../services/usersService';
import { useAuthStore } from '../../store/authStore';
import type { User, UserRole } from '../../types';
import { parseApiError } from '../../utils/apiError';

const PER_PAGE = 10;
const ROLES: UserRole[] = ['admin', 'manager', 'operator'];

export function UsersPage() {
  const currentUser = useAuthStore((state) => state.user);
  const isAdmin = currentUser?.role === 'admin';

  const [items, setItems] = useState<User[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('operator');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchUsers() {
      try {
        const response = await usersService.list({ page, perPage: PER_PAGE });
        if (!active) return;
        setItems(response.data.items);
        setTotal(response.data.total);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(parseApiError(err).message);
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void fetchUsers();
    return () => {
      active = false;
    };
  }, [page, reloadTick]);

  const triggerReload = () => {
    setIsLoading(true);
    setReloadTick((prev) => prev + 1);
  };

  const openCreateModal = () => {
    setFullName('');
    setEmail('');
    setPassword('');
    setRole('operator');
    setFormError(null);
    setFieldErrors({});
    setIsCreateOpen(true);
  };

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const localErrors: Record<string, string> = {};
    if (!fullName.trim()) localErrors.fullName = 'El nombre completo es obligatorio.';
    if (!email.trim()) localErrors.email = 'El correo es obligatorio.';
    if (password.length < 8) localErrors.password = 'La contraseña debe tener al menos 8 caracteres.';

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setIsSaving(true);
    try {
      await usersService.create({ fullName, email, password, role });
      setIsCreateOpen(false);
      setFeedback('Usuario agregado a la empresa correctamente.');
      triggerReload();
    } catch (err) {
      const parsed = parseApiError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRoleChange = async (member: User, nextRole: UserRole) => {
    if (member.role === nextRole) return;
    setUpdatingRoleId(member.id);
    setError(null);
    try {
      await usersService.changeRole(member.id, { role: nextRole });
      setFeedback(`Rol de ${member.fullName} actualizado a ${nextRole}.`);
      triggerReload();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleDelete = async () => {
    if (!deletingUser) return;
    setIsDeleting(true);
    setError(null);
    try {
      await usersService.remove(deletingUser.id);
      setDeletingUser(null);
      setFeedback('Usuario removido de la empresa.');
      triggerReload();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-main)]">Usuarios y Roles</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Miembros activos de tu empresa ({total} usuarios)
          </p>
        </div>
        {isAdmin && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            <span>Nuevo Usuario</span>
          </Button>
        )}
      </div>

      {!isAdmin && (
        <Alert variant="info">
          Solo los usuarios con rol <strong>admin</strong> pueden crear usuarios, modificar roles o
          remover miembros.
        </Alert>
      )}

      {feedback && (
        <Alert variant="success">
          <div className="flex items-center justify-between gap-2">
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="underline text-xs cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </Alert>
      )}

      {error && <Alert variant="error">{error}</Alert>}

      {isLoading ? (
        <div className="bg-[var(--bg-surface)] p-8 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] text-center text-sm text-[var(--text-muted)]">
          Cargando usuarios...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No hay usuarios registrados"
          description="Agrega integrantes a tu empresa y asigna roles de acceso."
        />
      ) : (
        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[var(--text-muted)]">
              <thead className="bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] text-xs uppercase font-semibold text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 sm:px-6 py-3">Usuario</th>
                  <th className="px-4 sm:px-6 py-3">Correo</th>
                  <th className="px-4 sm:px-6 py-3">Rol</th>
                  {isAdmin && <th className="px-4 sm:px-6 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((member) => {
                  const isSelf = member.id === currentUser?.id;
                  return (
                    <tr key={member.id} className="hover:bg-[var(--bg-muted)] transition-colors">
                      <td className="px-4 sm:px-6 py-3.5 font-medium text-[var(--text-main)]">
                        <div className="flex items-center gap-2">
                          <UserIcon className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
                          <span>{member.fullName}</span>
                          {isSelf && <Badge variant="primary">Tú</Badge>}
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-3.5">{member.email}</td>
                      <td className="px-4 sm:px-6 py-3.5">
                        {isAdmin && !isSelf ? (
                          <select
                            aria-label={`Rol de ${member.fullName}`}
                            value={member.role}
                            disabled={updatingRoleId === member.id}
                            onChange={(e) =>
                              void handleRoleChange(member, e.target.value as UserRole)
                            }
                            className="px-2.5 py-1 text-xs font-medium bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] capitalize"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Badge variant={member.role === 'admin' ? 'primary' : 'neutral'}>
                            <ShieldCheck className="w-3 h-3" />
                            <span className="capitalize">{member.role}</span>
                          </Badge>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-4 sm:px-6 py-3.5 text-right">
                          {isSelf ? (
                            <span className="text-xs text-[var(--text-muted)]">Sesión actual</span>
                          ) : (
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => setDeletingUser(member)}
                              aria-label={`Remover a ${member.fullName}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Remover</span>
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 sm:px-6 pb-4">
            <Pagination
              page={page}
              perPage={PER_PAGE}
              total={total}
              onPageChange={setPage}
              disabled={isLoading}
            />
          </div>
        </div>
      )}

      {/* Modal crear usuario */}
      <Modal
        isOpen={isCreateOpen}
        title="Crear Usuario en la Empresa"
        description="El nuevo usuario quedará asociado únicamente al tenant actual."
        onClose={() => setIsCreateOpen(false)}
      >
        {formError && (
          <Alert variant="error" className="mb-4">
            {formError}
          </Alert>
        )}

        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4" noValidate>
          <Input
            id="user-fullname"
            label="Nombre Completo"
            leftIcon={<UserIcon className="w-4 h-4" />}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={isSaving}
            placeholder="Ej. Ana Morales"
            error={fieldErrors.fullName}
            required
          />
          <Input
            id="user-email"
            label="Correo Electrónico"
            type="email"
            leftIcon={<Mail className="w-4 h-4" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSaving}
            placeholder="ana@empresa.com"
            error={fieldErrors.email}
            required
          />
          <Input
            id="user-password"
            label="Contraseña Temporal"
            type="password"
            showPasswordToggle
            leftIcon={<Lock className="w-4 h-4" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSaving}
            placeholder="Mínimo 8 caracteres"
            error={fieldErrors.password}
            required
          />
          <div>
            <label
              htmlFor="user-role"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Rol en la Empresa
            </label>
            <select
              id="user-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              disabled={isSaving}
              className="w-full px-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] capitalize"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {fieldErrors.role && (
              <p role="alert" className="mt-1 text-xs text-[var(--color-danger)]">
                {fieldErrors.role}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsCreateOpen(false)}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={isSaving}>
              Crear Usuario
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal confirmar eliminación */}
      <Modal
        isOpen={Boolean(deletingUser)}
        title="Remover Usuario"
        description="El usuario perderá acceso inmediato a esta empresa."
        onClose={() => setDeletingUser(null)}
      >
        <p className="text-sm text-[var(--text-muted)] mb-5">
          ¿Confirmas que deseas remover a{' '}
          <strong className="text-[var(--text-main)]">{deletingUser?.fullName}</strong> (
          {deletingUser?.email})?
        </p>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDeletingUser(null)}
            disabled={isDeleting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="danger"
            isLoading={isDeleting}
            onClick={() => void handleDelete()}
          >
            Remover
          </Button>
        </div>
      </Modal>
    </div>
  );
}
