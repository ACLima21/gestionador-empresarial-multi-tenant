import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDownCircle, ArrowUpCircle, ClipboardList, Plus, SlidersHorizontal } from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState } from '../../components/feedback/EmptyState';
import { Pagination } from '../../components/shared/Pagination';
import { Badge } from '../../components/ui/Badge';
import type { BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { productsService } from '../../services/productsService';
import { useAuthStore } from '../../store/authStore';
import type { InventoryMovement, MovementType, Product } from '../../types';
import { parseApiError } from '../../utils/apiError';

const PER_PAGE = 10;

const MOVEMENT_META: Record<MovementType, { label: string; variant: BadgeVariant }> = {
  in: { label: 'Entrada', variant: 'success' },
  out: { label: 'Salida', variant: 'danger' },
  adjustment: { label: 'Ajuste', variant: 'warning' },
  sale: { label: 'Venta', variant: 'primary' },
};

export function InventoryPage() {
  const user = useAuthStore((state) => state.user);
  const canAdjust = user?.role === 'admin' || user?.role === 'manager';

  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [typeFilter, setTypeFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [movementType, setMovementType] = useState<'in' | 'out' | 'adjustment'>('in');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadInitialProducts() {
      try {
        const res = await productsService.list({ page: 1, perPage: 100 });
        if (active) {
          setProducts(res.data.items);
        }
      } catch {
        // Error general se muestra en el listado principal
      }
    }

    void loadInitialProducts();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  useEffect(() => {
    let active = true;

    async function fetchMovements() {
      try {
        const res = await inventoryService.listMovements({
          page,
          perPage: PER_PAGE,
          productId: productFilter || undefined,
          movementType: typeFilter || undefined,
        });
        if (!active) return;
        setMovements(res.data.items);
        setTotal(res.data.total);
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

    void fetchMovements();
    return () => {
      active = false;
    };
  }, [page, productFilter, typeFilter, reloadTick]);

  const openModal = () => {
    setSelectedProductId(products[0]?.id ?? '');
    setMovementType('in');
    setQuantity('1');
    setReason('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedProductId) {
      setFormError('Selecciona un producto.');
      return;
    }

    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || (movementType === 'adjustment' ? parsedQty < 0 : parsedQty <= 0)) {
      setFormError(
        movementType === 'adjustment'
          ? 'El stock objetivo debe ser un entero mayor o igual a 0.'
          : 'La cantidad debe ser un entero mayor a 0.',
      );
      return;
    }

    setIsSaving(true);
    try {
      await inventoryService.createMovement({
        productId: selectedProductId,
        movementType,
        quantity: parsedQty,
        reason,
      });
      setIsModalOpen(false);
      setFeedback('Movimiento de inventario registrado y stock actualizado.');
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      setFormError(parseApiError(err).message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-main)]">Control de Inventario</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Kardex auditado de entradas, salidas, ajustes y descuentos por ventas ({total}{' '}
            movimientos)
          </p>
        </div>
        {canAdjust && (
          <Button type="button" onClick={openModal} disabled={products.length === 0}>
            <Plus className="w-4 h-4" />
            <span>Registrar Movimiento</span>
          </Button>
        )}
      </div>

      {!canAdjust && (
        <Alert variant="info">
          Tu rol (<strong>{user?.role}</strong>) puede consultar el historial de movimientos; solo{' '}
          <strong>admin</strong> y <strong>manager</strong> pueden registrar entradas, salidas o
          ajustes manuales.
        </Alert>
      )}

      {feedback && <Alert variant="success">{feedback}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {/* Filtros */}
      <div className="bg-[var(--bg-surface)] p-3 sm:p-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label
            htmlFor="inv-filter-product"
            className="block text-xs font-semibold text-[var(--text-muted)] uppercase mb-1"
          >
            Producto
          </label>
          <select
            id="inv-filter-product"
            value={productFilter}
            onChange={(e) => {
              setIsLoading(true);
              setPage(1);
              setProductFilter(e.target.value);
            }}
            className="w-full px-3 py-2 text-sm bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-[var(--text-main)]"
          >
            <option value="">Todos los productos</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name} (Stock: {p.stock})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="inv-filter-type"
            className="block text-xs font-semibold text-[var(--text-muted)] uppercase mb-1"
          >
            Tipo de Movimiento
          </label>
          <select
            id="inv-filter-type"
            value={typeFilter}
            onChange={(e) => {
              setIsLoading(true);
              setPage(1);
              setTypeFilter(e.target.value);
            }}
            className="w-full px-3 py-2 text-sm bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-[var(--text-main)]"
          >
            <option value="">Todos los tipos</option>
            <option value="in">Entrada</option>
            <option value="out">Salida</option>
            <option value="adjustment">Ajuste</option>
            <option value="sale">Venta</option>
          </select>
        </div>

        <div className="flex items-end">
          {(productFilter || typeFilter) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsLoading(true);
                setProductFilter('');
                setTypeFilter('');
                setPage(1);
              }}
            >
              Limpiar filtros
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="bg-[var(--bg-surface)] p-8 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] text-center text-sm text-[var(--text-muted)]">
          Cargando historial de inventario...
        </div>
      ) : movements.length === 0 ? (
        <EmptyState
          title="Sin movimientos de inventario"
          description="Registra una entrada, salida, ajuste o realiza una venta para ver el historial auditado."
          action={
            canAdjust && products.length > 0 ? (
              <Button type="button" size="sm" onClick={openModal}>
                <Plus className="w-4 h-4" />
                <span>Registrar primer movimiento</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[var(--text-muted)]">
              <thead className="bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] text-xs uppercase font-semibold text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 sm:px-6 py-3">Fecha</th>
                  <th className="px-4 sm:px-6 py-3">Producto</th>
                  <th className="px-4 sm:px-6 py-3">Tipo</th>
                  <th className="px-4 sm:px-6 py-3">Cantidad</th>
                  <th className="px-4 sm:px-6 py-3">Stock (Ant → Nuevo)</th>
                  <th className="px-4 sm:px-6 py-3">Motivo / Responsable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {movements.map((mv) => {
                  const meta = MOVEMENT_META[mv.movementType];
                  return (
                    <tr key={mv.id} className="hover:bg-[var(--bg-muted)] transition-colors">
                      <td className="px-4 sm:px-6 py-3.5 text-xs font-mono whitespace-nowrap">
                        {new Date(mv.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 sm:px-6 py-3.5">
                        <p className="font-medium text-[var(--text-main)]">{mv.productName}</p>
                        <p className="text-xs font-mono text-[var(--text-muted)]">
                          {mv.productSku}
                        </p>
                      </td>
                      <td className="px-4 sm:px-6 py-3.5">
                        <Badge variant={meta.variant}>
                          {mv.movementType === 'in' && <ArrowUpCircle className="w-3 h-3" />}
                          {(mv.movementType === 'out' || mv.movementType === 'sale') && (
                            <ArrowDownCircle className="w-3 h-3" />
                          )}
                          {mv.movementType === 'adjustment' && (
                            <SlidersHorizontal className="w-3 h-3" />
                          )}
                          <span>{meta.label}</span>
                        </Badge>
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 font-semibold text-[var(--text-main)]">
                        {mv.quantity}
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 font-mono text-xs">
                        {mv.previousStock} →{' '}
                        <strong className="text-[var(--text-main)]">{mv.newStock}</strong>
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 text-xs">
                        <p className="text-[var(--text-main)]">{mv.reason ?? 'Sin detalle'}</p>
                        {mv.userName && (
                          <p className="text-[var(--text-muted)]">Por: {mv.userName}</p>
                        )}
                      </td>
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
              onPageChange={(next) => {
                setIsLoading(true);
                setPage(next);
              }}
              disabled={isLoading}
            />
          </div>
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        title="Registrar Movimiento de Inventario"
        description="El stock del producto se actualizará de forma atómica dentro de tu empresa."
        onClose={() => setIsModalOpen(false)}
      >
        {formError && (
          <Alert variant="error" className="mb-4">
            {formError}
          </Alert>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="mv-product"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Producto
            </label>
            <select
              id="mv-product"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              disabled={isSaving}
              className="w-full px-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)]"
              required
            >
              <option value="">Selecciona un producto...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} (Stock actual: {p.stock})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="mv-type"
                className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
              >
                Tipo
              </label>
              <select
                id="mv-type"
                value={movementType}
                onChange={(e) =>
                  setMovementType(e.target.value as 'in' | 'out' | 'adjustment')
                }
                disabled={isSaving}
                className="w-full px-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)]"
              >
                <option value="in">Entrada (+ stock)</option>
                <option value="out">Salida (- stock)</option>
                <option value="adjustment">Ajuste (stock exacto)</option>
              </select>
            </div>

            <Input
              id="mv-quantity"
              label={movementType === 'adjustment' ? 'Nuevo Stock Exacto' : 'Cantidad'}
              type="number"
              min={movementType === 'adjustment' ? '0' : '1'}
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              disabled={isSaving}
              required
            />
          </div>

          <Input
            id="mv-reason"
            label="Motivo / Referencia (Opcional)"
            leftIcon={<ClipboardList className="w-4 h-4" />}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isSaving}
            placeholder="Ej. Reposición factura #1024"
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
              Guardar Movimiento
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
