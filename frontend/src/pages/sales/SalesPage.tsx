import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Ban,
  DollarSign,
  Eye,
  Plus,
  Receipt,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState } from '../../components/feedback/EmptyState';
import { Pagination } from '../../components/shared/Pagination';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { customersService } from '../../services/customersService';
import { productsService } from '../../services/productsService';
import { salesService } from '../../services/salesService';
import { useAuthStore } from '../../store/authStore';
import type { Customer, Product, SaleDetail, SalesKpi, SaleSummary } from '../../types';
import { parseApiError } from '../../utils/apiError';

const PER_PAGE = 10;

interface CartLine {
  productId: string;
  quantity: number;
}

export function SalesPage() {
  const user = useAuthStore((state) => state.user);
  const tenant = useAuthStore((state) => state.tenant);
  const canCancel = user?.role === 'admin' || user?.role === 'manager';
  const currency = tenant?.settings?.currency ?? 'USD';

  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [kpi, setKpi] = useState<SalesKpi | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Modal nueva venta
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [notes, setNotes] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal detalle / anulación
  const [selectedSale, setSelectedSale] = useState<SaleDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadCatalogs() {
      try {
        const [custRes, prodRes] = await Promise.all([
          customersService.list({ page: 1, perPage: 100 }),
          productsService.list({ page: 1, perPage: 100 }),
        ]);
        if (!active) return;
        setCustomers(custRes.data.items);
        setProducts(prodRes.data.items);
      } catch {
        // Error principal se reporta al cargar ventas
      }
    }

    void loadCatalogs();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  useEffect(() => {
    let active = true;

    async function fetchSales() {
      try {
        const [listRes, summaryRes] = await Promise.all([
          salesService.list({
            page,
            perPage: PER_PAGE,
            status: statusFilter || undefined,
          }),
          salesService.getSummary(),
        ]);
        if (!active) return;
        setSales(listRes.data.items);
        setTotal(listRes.data.total);
        setKpi(summaryRes.data);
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

    void fetchSales();
    return () => {
      active = false;
    };
  }, [page, statusFilter, reloadTick]);

  const openCreateModal = () => {
    setCustomerId('');
    setNotes('');
    const firstWithStock = products.find((p) => p.stock > 0) ?? products[0];
    setCart(firstWithStock ? [{ productId: firstWithStock.id, quantity: 1 }] : []);
    setFormError(null);
    setIsCreateOpen(true);
  };

  const addCartLine = () => {
    const unused = products.find((p) => !cart.some((c) => c.productId === p.id)) ?? products[0];
    if (!unused) return;
    setCart((prev) => [...prev, { productId: unused.id, quantity: 1 }]);
  };

  const updateCartLine = (index: number, patch: Partial<CartLine>) => {
    setCart((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const removeCartLine = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const estimatedTotal = cart.reduce((acc, line) => {
    const prod = products.find((p) => p.id === line.productId);
    return acc + (prod ? Number(prod.price) * line.quantity : 0);
  }, 0);

  const handleCreateSale = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (cart.length === 0) {
      setFormError('Agrega al menos un producto para registrar la venta.');
      return;
    }

    if (cart.some((l) => !l.productId || l.quantity <= 0)) {
      setFormError('Verifica que todos los ítems tengan producto y cantidad mayor a 0.');
      return;
    }

    setIsSaving(true);
    try {
      await salesService.create({
        customerId: customerId || undefined,
        notes,
        items: cart,
      });
      setIsCreateOpen(false);
      setFeedback('Venta registrada correctamente y stock descontado.');
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      setFormError(parseApiError(err).message);
    } finally {
      setIsSaving(false);
    }
  };

  const openDetail = async (saleId: string) => {
    setIsDetailLoading(true);
    setError(null);
    try {
      const res = await salesService.getById(saleId);
      setSelectedSale(res.data);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleCancelSale = async (saleId: string) => {
    setIsCancelling(true);
    setError(null);
    try {
      const res = await salesService.cancel(saleId);
      setSelectedSale(res.data);
      setFeedback('Venta anulada y stock restaurado en el inventario.');
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-main)]">Gestión de Ventas</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Registro de ventas con descuento automático de stock y detalle por ítems
          </p>
        </div>
        <Button type="button" onClick={openCreateModal} disabled={products.length === 0}>
          <Plus className="w-4 h-4" />
          <span>Nueva Venta</span>
        </Button>
      </div>

      {/* KPIs de Ventas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[var(--bg-surface)] p-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)] uppercase">
              Ventas Completadas
            </p>
            <p className="text-2xl font-bold text-[var(--text-main)] mt-1">
              {kpi ? kpi.completedSalesCount : '...'}
            </p>
          </div>
          <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-muted)]">
            <ShoppingCart className="w-5 h-5 text-[var(--color-primary)]" />
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)] uppercase">
              Ingresos Hoy ({currency})
            </p>
            <p className="text-2xl font-bold text-[var(--text-main)] mt-1">
              ${kpi ? Number(kpi.todayRevenue).toFixed(2) : '0.00'}
            </p>
          </div>
          <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-muted)]">
            <DollarSign className="w-5 h-5 text-[var(--color-primary)]" />
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)] uppercase">
              Ingresos Totales ({currency})
            </p>
            <p className="text-2xl font-bold text-[var(--text-main)] mt-1">
              ${kpi ? Number(kpi.totalRevenue).toFixed(2) : '0.00'}
            </p>
          </div>
          <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-muted)]">
            <Receipt className="w-5 h-5 text-[var(--color-primary)]" />
          </div>
        </div>
      </div>

      {feedback && <Alert variant="success">{feedback}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {/* Filtro por estado */}
      <div className="bg-[var(--bg-surface)] p-3 sm:p-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] flex flex-wrap items-center gap-3">
        <label htmlFor="sales-status-filter" className="text-xs font-semibold text-[var(--text-muted)] uppercase">
          Estado:
        </label>
        <select
          id="sales-status-filter"
          value={statusFilter}
          onChange={(e) => {
            setIsLoading(true);
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="px-3 py-1.5 text-sm bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-[var(--text-main)]"
        >
          <option value="">Todas</option>
          <option value="completed">Completadas</option>
          <option value="cancelled">Anuladas</option>
        </select>
      </div>

      {isLoading ? (
        <div className="bg-[var(--bg-surface)] p-8 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] text-center text-sm text-[var(--text-muted)]">
          Cargando ventas...
        </div>
      ) : sales.length === 0 ? (
        <EmptyState
          title="No hay ventas registradas"
          description="Registra una venta seleccionando productos del catálogo; el inventario se descontará automáticamente."
          action={
            products.length > 0 ? (
              <Button type="button" size="sm" onClick={openCreateModal}>
                <Plus className="w-4 h-4" />
                <span>Registrar primera venta</span>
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
                  <th className="px-4 sm:px-6 py-3">Cliente</th>
                  <th className="px-4 sm:px-6 py-3">Ítems</th>
                  <th className="px-4 sm:px-6 py-3">Total ({currency})</th>
                  <th className="px-4 sm:px-6 py-3">Estado</th>
                  <th className="px-4 sm:px-6 py-3 text-right">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-[var(--bg-muted)] transition-colors">
                    <td className="px-4 sm:px-6 py-3.5 text-xs font-mono whitespace-nowrap">
                      {new Date(sale.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 sm:px-6 py-3.5 font-medium text-[var(--text-main)]">
                      {sale.customerName ?? 'Consumidor Final'}
                    </td>
                    <td className="px-4 sm:px-6 py-3.5">{sale.itemsCount}</td>
                    <td className="px-4 sm:px-6 py-3.5 font-semibold text-[var(--text-main)]">
                      ${Number(sale.total).toFixed(2)}
                    </td>
                    <td className="px-4 sm:px-6 py-3.5">
                      <Badge variant={sale.status === 'completed' ? 'success' : 'danger'}>
                        {sale.status === 'completed' ? 'Completada' : 'Anulada'}
                      </Badge>
                    </td>
                    <td className="px-4 sm:px-6 py-3.5 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isDetailLoading}
                        onClick={() => void openDetail(sale.id)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver</span>
                      </Button>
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
              onPageChange={(next) => {
                setIsLoading(true);
                setPage(next);
              }}
              disabled={isLoading}
            />
          </div>
        </div>
      )}

      {/* Modal crear venta */}
      <Modal
        isOpen={isCreateOpen}
        title="Registrar Nueva Venta"
        description="El stock se valida y descuenta en una transacción atómica en el servidor."
        onClose={() => setIsCreateOpen(false)}
      >
        {formError && (
          <Alert variant="error" className="mb-4">
            {formError}
          </Alert>
        )}

        <form onSubmit={(e) => void handleCreateSale(e)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="sale-customer"
              className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
            >
              Cliente (Opcional)
            </label>
            <select
              id="sale-customer"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              disabled={isSaving}
              className="w-full px-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)]"
            >
              <option value="">Consumidor Final</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider">
                Productos
              </span>
              <Button type="button" variant="secondary" size="sm" onClick={addCartLine}>
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar línea</span>
              </Button>
            </div>

            {cart.map((line, index) => (
              <div key={index} className="flex items-center gap-2">
                <select
                  aria-label={`Producto línea ${index + 1}`}
                  value={line.productId}
                  onChange={(e) => updateCartLine(index, { productId: e.target.value })}
                  disabled={isSaving}
                  className="flex-1 px-2.5 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-xs sm:text-sm text-[var(--text-main)]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — ${Number(p.price).toFixed(2)} (Stock: {p.stock})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label={`Cantidad línea ${index + 1}`}
                  min="1"
                  step="1"
                  value={line.quantity}
                  onChange={(e) =>
                    updateCartLine(index, { quantity: Math.max(1, Number(e.target.value) || 1) })
                  }
                  disabled={isSaving}
                  className="w-20 px-2.5 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-main)]"
                />
                {cart.length > 1 && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => removeCartLine(index)}
                    aria-label={`Quitar línea ${index + 1}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <Input
            id="sale-notes"
            label="Notas / Referencia (Opcional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={isSaving}
            placeholder="Ej. Pago por transferencia"
          />

          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-muted)] border border-[var(--border-subtle)] flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase">
              Total Estimado ({currency})
            </span>
            <span className="text-lg font-bold text-[var(--text-main)]">
              ${estimatedTotal.toFixed(2)}
            </span>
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
              Confirmar Venta
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal detalle de venta */}
      <Modal
        isOpen={Boolean(selectedSale)}
        title="Detalle de Venta"
        description={
          selectedSale
            ? `Fecha: ${new Date(selectedSale.createdAt).toLocaleString()} · Vendedor: ${selectedSale.userName ?? '—'}`
            : undefined
        }
        onClose={() => setSelectedSale(null)}
      >
        {selectedSale && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span>
                Cliente:{' '}
                <strong className="text-[var(--text-main)]">
                  {selectedSale.customerName ?? 'Consumidor Final'}
                </strong>
              </span>
              <Badge variant={selectedSale.status === 'completed' ? 'success' : 'danger'}>
                {selectedSale.status === 'completed' ? 'Completada' : 'Anulada'}
              </Badge>
            </div>

            {selectedSale.notes && (
              <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-muted)] p-2.5 rounded-[var(--radius-md)]">
                Notas: {selectedSale.notes}
              </p>
            )}

            <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-[var(--radius-md)]">
              <table className="w-full text-left text-xs text-[var(--text-muted)]">
                <thead className="bg-[var(--bg-muted)] border-b border-[var(--border-subtle)] uppercase">
                  <tr>
                    <th className="px-3 py-2">Producto</th>
                    <th className="px-3 py-2">Cant.</th>
                    <th className="px-3 py-2">P. Unit.</th>
                    <th className="px-3 py-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {selectedSale.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <p className="font-medium text-[var(--text-main)]">{item.productName}</p>
                        <p className="font-mono text-[10px]">{item.productSku}</p>
                      </td>
                      <td className="px-3 py-2">{item.quantity}</td>
                      <td className="px-3 py-2">${Number(item.unitPrice).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-[var(--text-main)]">
                        ${Number(item.subtotal).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              <span className="text-sm font-semibold text-[var(--text-main)]">Total</span>
              <span className="text-lg font-bold text-[var(--color-primary)]">
                ${Number(selectedSale.total).toFixed(2)} {currency}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {canCancel && selectedSale.status === 'completed' && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  isLoading={isCancelling}
                  onClick={() => void handleCancelSale(selectedSale.id)}
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Anular y Restaurar Stock</span>
                </Button>
              )}
              <Button type="button" variant="secondary" size="sm" onClick={() => setSelectedSale(null)}>
                Cerrar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
