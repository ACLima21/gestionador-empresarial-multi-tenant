-- ============================================================================
-- Respaldo SQL completo (Esquema + Datos Demo Multi-Tenant)
-- Gestionador Empresarial Multi-Tenant — PostgreSQL 16
-- ============================================================================
-- Contiene el esquema completo (migraciones 0001 + 0002 + 0003) y los datos de
-- demostración de 2 empresas con identidades visuales y rubros distintos:
--   1) TecnoAndina S.A.         (tecnoandina   — tema azul #1d4ed8)
--   2) VerdeOrgánico Cía. Ltda. (verdeorganico — tema verde #059669)
--
-- Contraseña de todos los usuarios demo: Demo1234!
--
-- IMPORTANTE PARA SQLx:
-- - Si vas a arrancar el backend Rust con `cargo run`, deja que `cargo run`
--   aplique las migraciones SQLx primero y luego carga `backend/scripts/seed-demo.sql`
--   (o usa `.\backend\scripts\restore-db.ps1 -Mode Seed`).
-- - Si deseas restaurar una BD vacía solo para inspección SQL/pgAdmin/DBeaver,
--   puedes importar este archivo directamente con:
--   Get-Content docs/database/backup-demo.sql | docker exec -i gestionador-db psql -U gestionador -d gestionador
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS tenants (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL,
    subdomain  TEXT NOT NULL,
    plan       TEXT NOT NULL DEFAULT 'basic' CHECK (plan IN ('basic', 'pro', 'enterprise')),
    status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    settings   JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT tenants_subdomain_key UNIQUE (subdomain),
    CONSTRAINT tenants_subdomain_check CHECK (length(subdomain) BETWEEN 3 AND 30 AND subdomain ~ '^[a-z0-9][a-z0-9-]*[a-z0-9]$'),
    CONSTRAINT tenants_name_check CHECK (length(trim(name)) > 0)
);

CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email         TEXT NOT NULL CHECK (email = lower(email)),
    password_hash TEXT NOT NULL,
    full_name     TEXT NOT NULL,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT users_email_key UNIQUE (email),
    CONSTRAINT users_fullname_check CHECK (length(trim(full_name)) > 0)
);

CREATE TABLE IF NOT EXISTS memberships (
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tenant_id  UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    role       TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'operator')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, tenant_id)
);
CREATE INDEX IF NOT EXISTS idx_memberships_tenant ON memberships (tenant_id);

CREATE TABLE IF NOT EXISTS customers (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id  UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    email      TEXT,
    phone      TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customers_tenant_name ON customers (tenant_id, name);

CREATE TABLE IF NOT EXISTS products (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id  UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    sku        TEXT NOT NULL,
    name       TEXT NOT NULL,
    category   TEXT NOT NULL DEFAULT 'General',
    price      NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT products_tenant_sku_key UNIQUE (tenant_id, sku)
);
CREATE INDEX IF NOT EXISTS idx_products_tenant_name ON products (tenant_id, name);

CREATE TABLE IF NOT EXISTS inventory_movements (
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
CREATE INDEX IF NOT EXISTS idx_inv_movements_tenant_created ON inventory_movements (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inv_movements_tenant_product ON inventory_movements (tenant_id, product_id);

CREATE TABLE IF NOT EXISTS sales (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id  UUID REFERENCES customers(id) ON DELETE SET NULL,
    user_id      UUID REFERENCES users(id) ON DELETE SET NULL,
    status       TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'cancelled')),
    total        NUMERIC(12,2) NOT NULL CHECK (total >= 0),
    notes        TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sales_tenant_created ON sales (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sale_items (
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
CREATE INDEX IF NOT EXISTS idx_sale_items_tenant_sale ON sale_items (tenant_id, sale_id);

-- Datos de demostración (idempotentes)
INSERT INTO tenants (id, name, subdomain, plan, status, settings) VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'TecnoAndina S.A.',
    'tecnoandina',
    'enterprise',
    'active',
    '{"branding":{"primaryColor":"#1d4ed8","secondaryColor":"#0f172a","logoUrl":"https://placehold.co/200x60/1d4ed8/ffffff?text=TecnoAndina"},"locale":"es-EC","currency":"USD","timezone":"America/Guayaquil"}'::jsonb
),
(
    '22222222-2222-4222-8222-222222222222',
    'VerdeOrgánico Cía. Ltda.',
    'verdeorganico',
    'pro',
    'active',
    '{"branding":{"primaryColor":"#059669","secondaryColor":"#065f46","logoUrl":"https://placehold.co/200x60/059669/ffffff?text=VerdeOrganico"},"locale":"es-CO","currency":"USD","timezone":"America/Bogota"}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, email, password_hash, full_name, is_active) VALUES
('a1000001-0000-4000-8000-000000000001', 'admin@tecnoandina.demo', '$argon2id$v=19$m=19456,t=2,p=1$F4ZzpX1BjP10x1jA2/edzQ$X1oOyq1QPKEqjlG8XNDFZXm/zVP0DnfYsaeryJTtI9M', 'Carlos Mendoza', TRUE),
('a1000002-0000-4000-8000-000000000002', 'manager@tecnoandina.demo', '$argon2id$v=19$m=19456,t=2,p=1$BtkyTphr819+d6R4BbIOFQ$B6OLFHfvQUVnlV4fnzWVx/C+oyn+zSO4hVXAg17M2XU', 'Sofía Vega', TRUE),
('a1000003-0000-4000-8000-000000000003', 'operador@tecnoandina.demo', '$argon2id$v=19$m=19456,t=2,p=1$a/pEZtAs0ivLxBuU53ZHoA$SIx8PhBggWyAoDmvH2PT87jVKUfRHql2Y334qxhgytw', 'Diego Paredes', TRUE),
('b2000001-0000-4000-8000-000000000001', 'admin@verdeorganico.demo', '$argon2id$v=19$m=19456,t=2,p=1$95fM9meyXde80IdeOBUsAw$QMZL0W/FfuM0Iwq84kuB+7zeR/bptZicLBFYFzEAHzI', 'Valeria Ortiz', TRUE),
('b2000002-0000-4000-8000-000000000002', 'manager@verdeorganico.demo', '$argon2id$v=19$m=19456,t=2,p=1$YB4KwoXPCQd8wJnAzC4CoA$t44j460a4BkYlx1tryeVWb9a8naKRGAGW9tugf0KqXo', 'Mateo Salazar', TRUE),
('b2000003-0000-4000-8000-000000000003', 'operador@verdeorganico.demo', '$argon2id$v=19$m=19456,t=2,p=1$3v+AhbgEWpiDOla5hqJ1iQ$TjwHptzPGIGjl4+PZ3UVfuqqRZHeqKVJInu6fGQNv+c', 'Lucía Herrera', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO memberships (user_id, tenant_id, role) VALUES
('a1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'admin'),
('a1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'manager'),
('a1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'operator'),
('b2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'admin'),
('b2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'manager'),
('b2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'operator'),
('a1000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'manager')
ON CONFLICT (user_id, tenant_id) DO NOTHING;

INSERT INTO customers (id, tenant_id, name, email, phone) VALUES
('c1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Distribuidora Sierra Norte S.A.', 'compras@sierranorte.ec', '+593 2 244 1001'),
('c1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Comercial Pacífico Guayaquil', 'ti@comercialpacifico.ec', '+593 4 288 2020'),
('c1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Farmacias del Valle Cía. Ltda.', 'sistemas@farmaciasvalle.ec', '+593 2 299 3030'),
('c1000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'TechRetail Cuenca', 'contacto@techretail.ec', '+593 7 255 4040'),
('c2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Cafetería Aroma Central', 'pedidos@aromacentral.co', '+57 601 310 5001'),
('c2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'Supermercado BioVida', 'abastecimiento@biovida.co', '+57 604 420 6002'),
('c2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'Hotel Mirador Andino', 'cocina@miradorandino.co', '+57 601 740 7003'),
('c2000004-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Tienda Natural Raíces', 'hola@tiendaraices.co', '+57 602 890 8004')
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, tenant_id, sku, name, category, price, stock) VALUES
('d1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'TA-LAP-001', 'Laptop Empresarial Pro 14"', 'Computación', 1150.00, 12),
('d1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'TA-POS-002', 'Terminal Punto de Venta Táctil', 'Punto de Venta', 480.00, 8),
('d1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'TA-SCN-003', 'Lector Código de Barras 2D USB', 'Accesorios', 85.00, 25),
('d1000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'TA-PRT-004', 'Impresora Térmica 80mm WiFi', 'Punto de Venta', 165.00, 4),
('d1000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'TA-LIC-005', 'Licencia ERP Cloud Anual', 'Software', 320.00, 40),
('d2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'VO-CAF-001', 'Café Orgánico de Altura 500g', 'Café', 14.50, 42),
('d2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'VO-CHO-002', 'Chocolate Artesanal 70% Cacao', 'Confitería', 6.75, 60),
('d2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'VO-MIE-003', 'Miel Pura de Abeja Silvestre 1kg', 'Endulzantes', 18.00, 3),
('d2000004-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'VO-ACE-004', 'Aceite de Aguacate Extra Virgen 500ml', 'Despensa', 12.25, 18),
('d2000005-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222', 'VO-BOX-005', 'Caja Degustación Orgánica Premium', 'Regalos', 45.00, 9)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sales (id, tenant_id, customer_id, user_id, status, total, notes, created_at) VALUES
('e1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'c1000001-0000-4000-8000-000000000001', 'a1000001-0000-4000-8000-000000000001', 'completed', 2470.00, 'Equipamiento sucursal norte — pago por transferencia', now() - interval '2 days'),
('e1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'c1000002-0000-4000-8000-000000000002', 'a1000003-0000-4000-8000-000000000003', 'completed', 1290.00, 'Renovación POS y licencias', now() - interval '3 hours'),
('e1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'c1000004-0000-4000-8000-000000000004', 'a1000002-0000-4000-8000-000000000002', 'cancelled', 330.00, 'Pedido duplicado — anulado con reposición de stock', now() - interval '1 day'),
('e2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'c2000001-0000-4000-8000-000000000001', 'b2000001-0000-4000-8000-000000000001', 'completed', 212.50, 'Despacho semanal de café y chocolate', now() - interval '2 days'),
('e2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'c2000002-0000-4000-8000-000000000002', 'b2000003-0000-4000-8000-000000000003', 'completed', 225.00, 'Pedido promocional cajas degustación y miel', now() - interval '2 hours'),
('e2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'c2000003-0000-4000-8000-000000000003', 'b2000002-0000-4000-8000-000000000002', 'cancelled', 73.50, 'Cambio de fecha de entrega — anulado', now() - interval '1 day')
ON CONFLICT (id) DO NOTHING;

INSERT INTO sale_items (id, tenant_id, sale_id, product_id, product_name, product_sku, quantity, unit_price, subtotal) VALUES
('f1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'e1000001-0000-4000-8000-000000000001', 'd1000001-0000-4000-8000-000000000001', 'Laptop Empresarial Pro 14"', 'TA-LAP-001', 2, 1150.00, 2300.00),
('f1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'e1000001-0000-4000-8000-000000000001', 'd1000003-0000-4000-8000-000000000003', 'Lector Código de Barras 2D USB', 'TA-SCN-003', 2, 85.00, 170.00),
('f1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'e1000002-0000-4000-8000-000000000002', 'd1000002-0000-4000-8000-000000000002', 'Terminal Punto de Venta Táctil', 'TA-POS-002', 2, 480.00, 960.00),
('f1000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'e1000002-0000-4000-8000-000000000002', 'd1000004-0000-4000-8000-000000000004', 'Impresora Térmica 80mm WiFi', 'TA-PRT-004', 2, 165.00, 330.00),
('f1000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'e1000003-0000-4000-8000-000000000003', 'd1000004-0000-4000-8000-000000000004', 'Impresora Térmica 80mm WiFi', 'TA-PRT-004', 2, 165.00, 330.00),
('f2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'e2000001-0000-4000-8000-000000000001', 'd2000001-0000-4000-8000-000000000001', 'Café Orgánico de Altura 500g', 'VO-CAF-001', 10, 14.50, 145.00),
('f2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'e2000001-0000-4000-8000-000000000001', 'd2000002-0000-4000-8000-000000000002', 'Chocolate Artesanal 70% Cacao', 'VO-CHO-002', 10, 6.75, 67.50),
('f2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'e2000002-0000-4000-8000-000000000002', 'd2000005-0000-4000-8000-000000000005', 'Caja Degustación Orgánica Premium', 'VO-BOX-005', 3, 45.00, 135.00),
('f2000004-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'e2000002-0000-4000-8000-000000000002', 'd2000003-0000-4000-8000-000000000003', 'Miel Pura de Abeja Silvestre 1kg', 'VO-MIE-003', 5, 18.00, 90.00),
('f2000005-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222', 'e2000003-0000-4000-8000-000000000003', 'd2000004-0000-4000-8000-000000000004', 'Aceite de Aguacate Extra Virgen 500ml', 'VO-ACE-004', 6, 12.25, 73.50)
ON CONFLICT (id) DO NOTHING;

INSERT INTO inventory_movements (id, tenant_id, product_id, user_id, movement_type, quantity, previous_stock, new_stock, reason, created_at) VALUES
('91000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'd1000001-0000-4000-8000-000000000001', 'a1000001-0000-4000-8000-000000000001', 'in', 14, 0, 14, 'Stock inicial de apertura', now() - interval '5 days'),
('91000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'd1000001-0000-4000-8000-000000000001', 'a1000001-0000-4000-8000-000000000001', 'sale', 2, 14, 12, 'Venta e1000001-0000-4000-8000-000000000001', now() - interval '2 days'),
('91000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'd1000002-0000-4000-8000-000000000002', 'a1000002-0000-4000-8000-000000000002', 'in', 10, 0, 10, 'Importación lote Q4', now() - interval '4 days'),
('91000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'd1000002-0000-4000-8000-000000000002', 'a1000003-0000-4000-8000-000000000003', 'sale', 2, 10, 8, 'Venta e1000002-0000-4000-8000-000000000002', now() - interval '3 hours'),
('91000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'd1000004-0000-4000-8000-000000000004', 'a1000002-0000-4000-8000-000000000002', 'in', 6, 0, 6, 'Compra proveedor local', now() - interval '4 days'),
('91000006-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'd1000004-0000-4000-8000-000000000004', 'a1000002-0000-4000-8000-000000000002', 'in', 2, 4, 6, 'Anulación de venta e1000003-0000-4000-8000-000000000003', now() - interval '20 hours'),
('91000007-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'd1000004-0000-4000-8000-000000000004', 'a1000003-0000-4000-8000-000000000003', 'sale', 2, 6, 4, 'Venta e1000002-0000-4000-8000-000000000002', now() - interval '3 hours'),
('92000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'd2000001-0000-4000-8000-000000000001', 'b2000001-0000-4000-8000-000000000001', 'in', 52, 0, 52, 'Cosecha lote diciembre', now() - interval '5 days'),
('92000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'd2000001-0000-4000-8000-000000000001', 'b2000001-0000-4000-8000-000000000001', 'sale', 10, 52, 42, 'Venta e2000001-0000-4000-8000-000000000001', now() - interval '2 days'),
('92000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'd2000003-0000-4000-8000-000000000003', 'b2000002-0000-4000-8000-000000000002', 'in', 8, 0, 8, 'Recepción apiario sierra', now() - interval '4 days'),
('92000004-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'd2000003-0000-4000-8000-000000000003', 'b2000003-0000-4000-8000-000000000003', 'sale', 5, 8, 3, 'Venta e2000002-0000-4000-8000-000000000002', now() - interval '2 hours'),
('92000005-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222', 'd2000005-0000-4000-8000-000000000005', 'b2000001-0000-4000-8000-000000000001', 'in', 12, 0, 12, 'Armado cajas navideñas', now() - interval '3 days'),
('92000006-0000-4000-8000-000000000006', '22222222-2222-4222-8222-222222222222', 'd2000005-0000-4000-8000-000000000005', 'b2000003-0000-4000-8000-000000000003', 'sale', 3, 12, 9, 'Venta e2000002-0000-4000-8000-000000000002', now() - interval '2 hours'),
('92000007-0000-4000-8000-000000000007', '22222222-2222-4222-8222-222222222222', 'd2000004-0000-4000-8000-000000000004', 'b2000002-0000-4000-8000-000000000002', 'adjustment', 18, 19, 18, 'Conteo físico mensual (1 frasco dañado)', now() - interval '12 hours')
ON CONFLICT (id) DO NOTHING;

COMMIT;
