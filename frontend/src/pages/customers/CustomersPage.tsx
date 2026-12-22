import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Mail, Pencil, Phone, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState } from '../../components/feedback/EmptyState';
import { Pagination } from '../../components/shared/Pagination';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { customersService } from '../../services/customersService';
import { useAuthStore } from '../../store/authStore';
import type { Customer } from '../../types';
import { parseApiError } from '../../utils/apiError';

const PER_PAGE = 10;

export function CustomersPage() {
  const user = useAuthStore((state) => state.user);
  const canDelete = user?.role === 'admin' || user?.role === 'manager';

  const [items, setItems] = useState<Customer[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchCustomers() {
      try {
        const response = await customersService.list({
          page,
          perPage: PER_PAGE,
          q: appliedSearch || undefined,
        });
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

    void fetchCustomers();
    return () => {
      active = false;
    };
  }, [page, appliedSearch, reloadTick]);

  const triggerReload = () => {
    setIsLoading(true);
    setReloadTick((prev) => prev + 1);
  };

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setPage(1);
    setAppliedSearch(search.trim());
  };

  const openCreateModal = () => {
    setEditingCustomer(null);
    setName('');
    setEmail('');
    setPhone('');
    setFormError(null);
    setFieldErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setName(customer.name);
    setEmail(customer.email ?? '');
    setPhone(customer.phone ?? '');
    setFormError(null);
    setFieldErrors({});
    setIsModalOpen(true);
  };

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!name.trim()) {
      setFieldErrors({ name: 'El nombre del cliente es obligatorio.' });
      return;
    }

    setIsSaving(true);
    try {
      if (editingCustomer) {
        await customersService.update(editingCustomer.id, {
          name,
          email: email.trim() ? email : null,
          phone: phone.trim() ? phone : null,
        });
        setFeedback('Cliente actualizado correctamente.');
      } else {
        await customersService.create({
          name,
          email: email.trim() ? email : null,
          phone: phone.trim() ? phone : null,
        });
        setFeedback('Cliente creado correctamente.');
      }
      setIsModalOpen(false);
      triggerReload();
    } catch (err) {
      const parsed = parseApiError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingCustomer) return;
    setIsDeleting(true);
    setError(null);
    try {
      await customersService.remove(deletingCustomer.id);
      setDeletingCustomer(null);
      setFeedback('Cliente eliminado correctamente.');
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
          <h2 className="text-xl font-bold text-[var(--text-main)]">Gestión de Clientes</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Directorio de clientes aislado por empresa ({total} registrados)
          </p>
        </div>
        <Button type="button" onClick={openCreateModal}>
          <Plus className="w-4 h-4" />
          <span>Nuevo Cliente</span>
        </Button>
      </div>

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

      <form
        onSubmit={handleSearchSubmit}
        className="bg-[var(--bg-surface)] p-3 sm:p-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente por nombre o correo..."
            aria-label="Buscar clientes"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" variant="secondary" size="sm">
            Buscar
          </Button>
          {appliedSearch && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setAppliedSearch('');
                setPage(1);
              }}
            >
              Limpiar
            </Button>
          )}
        </div>
      </form>

      {isLoading ? (
        <div className="bg-[var(--bg-surface)] p-8 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] text-center text-sm text-[var(--text-muted)]">
          Cargando clientes...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={appliedSearch ? 'Sin coincidencias' : 'Aún no hay clientes registrados'}
          description={
            appliedSearch
              ? 'Prueba con otro término de búsqueda o limpia los filtros.'
              : 'Registra tu primer cliente para comenzar a operar en tu empresa.'
          }
          action={
            <Button type="button" size="sm" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              <span>Crear primer cliente</span>
            </Button>
          }
        />
      ) : (
        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[var(--text-muted)]">
              <thead className="bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] text-xs uppercase font-semibold text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 sm:px-6 py-3">Cliente</th>
                  <th className="px-4 sm:px-6 py-3">Correo</th>
                  <th className="px-4 sm:px-6 py-3">Teléfono</th>
                  <th className="px-4 sm:px-6 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((customer) => (
                  <tr key={customer.id} className="hover:bg-[var(--bg-muted)] transition-colors">
                    <td className="px-4 sm:px-6 py-3.5 font-medium text-[var(--text-main)]">
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
                        <span>{customer.name}</span>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-3.5">
                      {customer.email ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>{customer.email}</span>
                        </span>
                      ) : (
                        <span className="text-xs opacity-60">Sin correo</span>
                      )}
                    </td>
                    <td className="px-4 sm:px-6 py-3.5">
                      {customer.phone ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>{customer.phone}</span>
                        </span>
                      ) : (
                        <span className="text-xs opacity-60">Sin teléfono</span>
                      )}
                    </td>
                    <td className="px-4 sm:px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(customer)}
                          aria-label={`Editar ${customer.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Editar</span>
                        </Button>
                        {canDelete && (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => setDeletingCustomer(customer)}
                            aria-label={`Eliminar ${customer.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Eliminar</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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

      {/* Modal crear / editar cliente */}
      <Modal
        isOpen={isModalOpen}
        title={editingCustomer ? 'Editar Cliente' : 'Nuevo Cliente'}
        description="Los datos se guardan de forma aislada dentro de tu empresa activa."
        onClose={() => setIsModalOpen(false)}
      >
        {formError && (
          <Alert variant="error" className="mb-4">
            {formError}
          </Alert>
        )}

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4" noValidate>
          <Input
            id="customer-name"
            label="Nombre Completo o Razón Social"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isSaving}
            placeholder="Ej. Distribuidora Central S.A."
            error={fieldErrors.name}
            required
          />
          <Input
            id="customer-email"
            label="Correo Electrónico (Opcional)"
            type="email"
            leftIcon={<Mail className="w-4 h-4" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSaving}
            placeholder="contacto@cliente.com"
            error={fieldErrors.email}
          />
          <Input
            id="customer-phone"
            label="Teléfono (Opcional)"
            type="tel"
            leftIcon={<Phone className="w-4 h-4" />}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={isSaving}
            placeholder="+593 99 000 0000"
            error={fieldErrors.phone}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={isSaving}>
              {editingCustomer ? 'Guardar Cambios' : 'Crear Cliente'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal confirmar eliminación */}
      <Modal
        isOpen={Boolean(deletingCustomer)}
        title="Eliminar Cliente"
        description="Esta acción eliminará el registro de forma permanente."
        onClose={() => setDeletingCustomer(null)}
      >
        <p className="text-sm text-[var(--text-muted)] mb-5">
          ¿Confirmas que deseas eliminar a{' '}
          <strong className="text-[var(--text-main)]">{deletingCustomer?.name}</strong>?
        </p>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDeletingCustomer(null)}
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
            Eliminar
          </Button>
        </div>
      </Modal>
    </div>
  );
}
