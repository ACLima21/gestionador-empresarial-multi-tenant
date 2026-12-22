CREATE TABLE inventory_movements (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    product_id     UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id        UUID REFERENCES users(id) ON DELETE SET NULL,
    movement_type  TEXT NOT NULL CHECK (movement_type IN ('in', 'out', 'adjustment', 'sale')),
    quantity       INTEGER NOT NULL CHECK (quantity >= 0 AND (movement_type = 'adjustment' OR quantity > 0)),
    previous_stock INTEGER NOT NULL CHECK (previous_stock >= 0),
    new_stock      INTEGER NOT NULL CHECK (new_stock >= 0),
    reason         TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_inv_movements_tenant_created ON inventory_movements (tenant_id, created_at DESC);
CREATE INDEX idx_inv_movements_tenant_product ON inventory_movements (tenant_id, product_id);

CREATE TABLE sales (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id  UUID REFERENCES customers(id) ON DELETE SET NULL,
    user_id      UUID REFERENCES users(id) ON DELETE SET NULL,
    status       TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'cancelled')),
    total        NUMERIC(12,2) NOT NULL CHECK (total >= 0),
    notes        TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sales_tenant_created ON sales (tenant_id, created_at DESC);

CREATE TABLE sale_items (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    sale_id      UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    product_id   UUID REFERENCES products(id) ON DELETE SET NULL,
    product_name TEXT NOT NULL,
    product_sku  TEXT NOT NULL,
    quantity     INTEGER NOT NULL CHECK (quantity > 0),
    unit_price   NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    subtotal     NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0)
);
CREATE INDEX idx_sale_items_tenant_sale ON sale_items (tenant_id, sale_id);
