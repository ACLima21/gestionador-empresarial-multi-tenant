import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Box, Pencil, Plus, Search, Tag, Trash2 } from 'lucide-react';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState } from '../../components/feedback/EmptyState';
import { Pagination } from '../../components/shared/Pagination';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { productsService } from '../../services/productsService';
import { useAuthStore } from '../../store/authStore';
import type { Product } from '../../types';
import { parseApiError } from '../../utils/apiError';

const PER_PAGE = 10;

export function ProductsListPage() {
  const user = useAuthStore((state) => state.user);
  const tenant = useAuthStore((state) => state.tenant);
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const currency = tenant?.settings?.currency ?? 'USD';

  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedCategory, setAppliedCategory] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [price, setPrice] = useState('0');
  const [stock, setStock] = useState('0');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchProducts() {
      try {
        const response = await productsService.list({
          page,
          perPage: PER_PAGE,
          q: appliedSearch || undefined,
          category: appliedCategory || undefined,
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

    void fetchProducts();
    return () => {
      active = false;
    };
  }, [page, appliedSearch, appliedCategory, reloadTick]);

  const triggerReload = () => {
    setIsLoading(true);
    setReloadTick((prev) => prev + 1);
  };

  const handleFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setPage(1);
    setAppliedSearch(search.trim());
    setAppliedCategory(categoryFilter.trim());
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setSku('');
    setName('');
    setCategory('General');
    setPrice('0');
    setStock('0');
    setFormError(null);
    setFieldErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setSku(product.sku);
    setName(product.name);
    setCategory(product.category);
    setPrice(String(product.price));
    setStock(String(product.stock));
    setFormError(null);
    setFieldErrors({});
    setIsModalOpen(true);
  };

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsedPrice = Number(price);
    const parsedStock = Number(stock);
    const localErrors: Record<string, string> = {};

    if (!sku.trim()) localErrors.sku = 'El SKU es obligatorio.';
    if (!name.trim()) localErrors.name = 'El nombre del producto es obligatorio.';
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      localErrors.price = 'Ingresa un precio válido mayor o igual a 0.';
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      localErrors.stock = 'El stock debe ser un número entero mayor o igual a 0.';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setIsSaving(true);
    try {
      if (editingProduct) {
        await productsService.update(editingProduct.id, {
          sku,
          name,
          category: category.trim() || 'General',
          price: parsedPrice,
          stock: parsedStock,
        });
        setFeedback('Producto actualizado correctamente.');
      } else {
        await productsService.create({
          sku,
          name,
          category: category.trim() || 'General',
          price: parsedPrice,
          stock: parsedStock,
        });
        setFeedback('Producto creado correctamente.');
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
    if (!deletingProduct) return;
    setIsDeleting(true);
    setError(null);
    try {
      await productsService.remove(deletingProduct.id);
      setDeletingProduct(null);
      setFeedback('Producto eliminado correctamente.');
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
          <h2 className="text-xl font-bold text-[var(--text-main)]">Catálogo de Productos</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Inventario y precios aislados por empresa ({total} productos)
          </p>
        </div>
        {canManage && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            <span>Nuevo Producto</span>
          </Button>
        )}
      </div>

      {!canManage && (
        <Alert variant="info">
          Tu rol actual (<strong>{user?.role}</strong>) tiene acceso de solo lectura sobre el
          catálogo de productos.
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

      <form
        onSubmit={handleFilterSubmit}
        className="bg-[var(--bg-surface)] p-3 sm:p-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] flex flex-col md:flex-row items-stretch md:items-center gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por SKU o nombre..."
            aria-label="Buscar productos"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
          />
        </div>
        <div className="relative md:w-52">
          <Tag className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            placeholder="Categoría..."
            aria-label="Filtrar por categoría"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" variant="secondary" size="sm">
            Filtrar
          </Button>
          {(appliedSearch || appliedCategory) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setCategoryFilter('');
                setAppliedSearch('');
                setAppliedCategory('');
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
          Cargando productos...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={
            appliedSearch || appliedCategory
              ? 'Sin productos que coincidan'
              : 'No hay productos en tu catálogo'
          }
          description={
            appliedSearch || appliedCategory
              ? 'Ajusta los filtros para ver otros registros.'
              : 'Agrega productos con SKU, categoría, precio y stock inicial.'
          }
          action={
            canManage ? (
              <Button type="button" size="sm" onClick={openCreateModal}>
                <Plus className="w-4 h-4" />
                <span>Crear primer producto</span>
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
                  <th className="px-4 sm:px-6 py-3">SKU</th>
                  <th className="px-4 sm:px-6 py-3">Producto</th>
                  <th className="px-4 sm:px-6 py-3">Categoría</th>
                  <th className="px-4 sm:px-6 py-3">Precio ({currency})</th>
                  <th className="px-4 sm:px-6 py-3">Stock</th>
                  {canManage && <th className="px-4 sm:px-6 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((product) => {
                  const numericPrice = Number(product.price);
                  const stockVariant =
                    product.stock === 0 ? 'danger' : product.stock <= 5 ? 'warning' : 'success';

                  return (
                    <tr key={product.id} className="hover:bg-[var(--bg-muted)] transition-colors">
                      <td className="px-4 sm:px-6 py-3.5 font-mono text-xs text-[var(--color-primary)] font-medium">
                        {product.sku}
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 font-medium text-[var(--text-main)]">
                        <div className="flex items-center gap-2">
                          <Box className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          <span>{product.name}</span>
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-3.5">
                        <Badge variant="neutral">
                          <Tag className="w-3 h-3" />
                          <span>{product.category}</span>
                        </Badge>
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 font-semibold text-[var(--text-main)]">
                        ${numericPrice.toFixed(2)}
                      </td>
                      <td className="px-4 sm:px-6 py-3.5">
                        <Badge variant={stockVariant}>{product.stock} uds.</Badge>
                      </td>
                      {canManage && (
                        <td className="px-4 sm:px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(product)}
                              aria-label={`Editar ${product.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Editar</span>
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => setDeletingProduct(product)}
                              aria-label={`Eliminar ${product.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Eliminar</span>
                            </Button>
                          </div>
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

      {/* Modal crear / editar producto */}
      <Modal
        isOpen={isModalOpen}
        title={editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
        description="El SKU debe ser único dentro de tu empresa."
        onClose={() => setIsModalOpen(false)}
      >
        {formError && (
          <Alert variant="error" className="mb-4">
            {formError}
          </Alert>
        )}

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              id="product-sku"
              label="SKU"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              disabled={isSaving}
              placeholder="Ej. PRD-001"
              className="font-mono"
              error={fieldErrors.sku}
              required
            />
            <Input
              id="product-category"
              label="Categoría"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={isSaving}
              placeholder="General"
              error={fieldErrors.category}
            />
          </div>

          <Input
            id="product-name"
            label="Nombre del Producto"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isSaving}
            placeholder="Ej. Licencia Servidor Pro"
            error={fieldErrors.name}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              id="product-price"
              label={`Precio (${currency})`}
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={isSaving}
              error={fieldErrors.price}
              required
            />
            <Input
              id="product-stock"
              label="Stock Disponible"
              type="number"
              min="0"
              step="1"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              disabled={isSaving}
              error={fieldErrors.stock}
              required
            />
          </div>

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
              {editingProduct ? 'Guardar Cambios' : 'Crear Producto'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal confirmar eliminación */}
      <Modal
        isOpen={Boolean(deletingProduct)}
        title="Eliminar Producto"
        description="Esta acción eliminará el producto del catálogo de tu empresa."
        onClose={() => setDeletingProduct(null)}
      >
        <p className="text-sm text-[var(--text-muted)] mb-5">
          ¿Confirmas que deseas eliminar{' '}
          <strong className="text-[var(--text-main)]">{deletingProduct?.name}</strong> (
          <code className="font-mono">{deletingProduct?.sku}</code>)?
        </p>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDeletingProduct(null)}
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
