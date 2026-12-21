-- ============================================================================
-- Seed de demostración multi-tenant — Gestionador Empresarial Multi-Tenant
-- ============================================================================
-- Pobla TODAS las tablas de negocio con 2 empresas de identidades visuales y
-- rubros completamente distintos:
--   1) TecnoAndina S.A.        (subdomain: tecnoandina   | Tema Azul #1d4ed8)
--   2) VerdeOrgánico Cía. Ltda.(subdomain: verdeorganico | Tema Verde #059669)
--
-- Contraseña de todos los usuarios demo: Demo1234!
-- (Hashes Argon2id reales generados con parámetros m=19456, t=2, p=1)
--
-- Nota: admin@tecnoandina.demo pertenece a AMBAS empresas (admin en TecnoAndina
-- y manager en VerdeOrgánico) para probar login multiempresa y switch-tenant.
--
-- Uso (después de levantar PostgreSQL y correr las migraciones SQLx):
--   Get-Content backend/scripts/seed-demo.sql | docker exec -i gestionador-db psql -U gestionador -d gestionador
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. TENANTS (2 empresas con identidad visual y configuración distinta)
-- ----------------------------------------------------------------------------
INSERT INTO tenants (id, name, subdomain, plan, status, settings) VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'TecnoAndina S.A.',
    'tecnoandina',
    'enterprise',
    'active',
    '{
      "branding": {
        "primaryColor": "#1d4ed8",
        "secondaryColor": "#0f172a",
        "logoUrl": "https://placehold.co/200x60/1d4ed8/ffffff?text=TecnoAndina"
      },
      "locale": "es-EC",
      "currency": "USD",
      "timezone": "America/Guayaquil"
    }'::jsonb
),
(
    '22222222-2222-4222-8222-222222222222',
    'VerdeOrgánico Cía. Ltda.',
    'verdeorganico',
    'pro',
    'active',
    '{
      "branding": {
        "primaryColor": "#059669",
        "secondaryColor": "#065f46",
        "logoUrl": "https://placehold.co/200x60/059669/ffffff?text=VerdeOrganico"
      },
      "locale": "es-CO",
      "currency": "USD",
      "timezone": "America/Bogota"
    }'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. USERS (6 usuarios reales — contraseña: Demo1234!)
-- ----------------------------------------------------------------------------
INSERT INTO users (id, email, password_hash, full_name, is_active) VALUES
-- Usuarios TecnoAndina S.A.
(
    'a1000001-0000-4000-8000-000000000001',
    'admin@tecnoandina.demo',
    '$argon2id$v=19$m=19456,t=2,p=1$F4ZzpX1BjP10x1jA2/edzQ$X1oOyq1QPKEqjlG8XNDFZXm/zVP0DnfYsaeryJTtI9M',
    'Carlos Mendoza',
    TRUE
),
(
    'a1000002-0000-4000-8000-000000000002',
    'manager@tecnoandina.demo',
    '$argon2id$v=19$m=19456,t=2,p=1$BtkyTphr819+d6R4BbIOFQ$B6OLFHfvQUVnlV4fnzWVx/C+oyn+zSO4hVXAg17M2XU',
    'Sofía Vega',
    TRUE
),
(
    'a1000003-0000-4000-8000-000000000003',
    'operador@tecnoandina.demo',
    '$argon2id$v=19$m=19456,t=2,p=1$a/pEZtAs0ivLxBuU53ZHoA$SIx8PhBggWyAoDmvH2PT87jVKUfRHql2Y334qxhgytw',
    'Diego Paredes',
    TRUE
),
-- Usuarios VerdeOrgánico Cía. Ltda.
(
    'b2000001-0000-4000-8000-000000000001',
    'admin@verdeorganico.demo',
    '$argon2id$v=19$m=19456,t=2,p=1$95fM9meyXde80IdeOBUsAw$QMZL0W/FfuM0Iwq84kuB+7zeR/bptZicLBFYFzEAHzI',
    'Valeria Ortiz',
    TRUE
),
(
    'b2000002-0000-4000-8000-000000000002',
    'manager@verdeorganico.demo',
    '$argon2id$v=19$m=19456,t=2,p=1$YB4KwoXPCQd8wJnAzC4CoA$t44j460a4BkYlx1tryeVWb9a8naKRGAGW9tugf0KqXo',
    'Mateo Salazar',
    TRUE
),
(
    'b2000003-0000-4000-8000-000000000003',
    'operador@verdeorganico.demo',
    '$argon2id$v=19$m=19456,t=2,p=1$3v+AhbgEWpiDOla5hqJ1iQ$TjwHptzPGIGjl4+PZ3UVfuqqRZHeqKVJInu6fGQNv+c',
    'Lucía Herrera',
    TRUE
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. MEMBERSHIPS (roles por empresa + membresía multi-empresa para Carlos)
-- ----------------------------------------------------------------------------
INSERT INTO memberships (user_id, tenant_id, role) VALUES
-- TecnoAndina S.A.
('a1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'admin'),
('a1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'manager'),
('a1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'operator'),
-- VerdeOrgánico Cía. Ltda.
('b2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'admin'),
('b2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'manager'),
('b2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'operator'),
-- Membresía multi-empresa: Carlos Mendoza también colabora como manager en VerdeOrgánico
('a1000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'manager')
ON CONFLICT (user_id, tenant_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. CUSTOMERS (4 clientes por empresa, completamente aislados)
-- ----------------------------------------------------------------------------
INSERT INTO customers (id, tenant_id, name, email, phone) VALUES
-- Clientes TecnoAndina S.A.
('c1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Distribuidora Sierra Norte S.A.', 'compras@sierranorte.ec', '+593 2 244 1001'),
('c1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Comercial Pacífico Guayaquil', 'ti@comercialpacifico.ec', '+593 4 288 2020'),
('c1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Farmacias del Valle Cía. Ltda.', 'sistemas@farmaciasvalle.ec', '+593 2 299 3030'),
('c1000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'TechRetail Cuenca', 'contacto@techretail.ec', '+593 7 255 4040'),
-- Clientes VerdeOrgánico Cía. Ltda.
('c2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Cafetería Aroma Central', 'pedidos@aromacentral.co', '+57 601 310 5001'),
('c2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'Supermercado BioVida', 'abastecimiento@biovida.co', '+57 604 420 6002'),
('c2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'Hotel Mirador Andino', 'cocina@miradorandino.co', '+57 601 740 7003'),
('c2000004-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Tienda Natural Raíces', 'hola@tiendaraices.co', '+57 602 890 8004')
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. PRODUCTS (5 productos por empresa, incluyendo casos de stock bajo <= 5)
-- ----------------------------------------------------------------------------
INSERT INTO products (id, tenant_id, sku, name, category, price, stock) VALUES
-- Productos TecnoAndina S.A.
('d1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'TA-LAP-001', 'Laptop Empresarial Pro 14"', 'Computación', 1150.00, 12),
('d1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'TA-POS-002', 'Terminal Punto de Venta Táctil', 'Punto de Venta', 480.00, 8),
('d1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'TA-SCN-003', 'Lector Código de Barras 2D USB', 'Accesorios', 85.00, 25),
('d1000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'TA-PRT-004', 'Impresora Térmica 80mm WiFi', 'Punto de Venta', 165.00, 4),
('d1000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'TA-LIC-005', 'Licencia ERP Cloud Anual', 'Software', 320.00, 40),
-- Productos VerdeOrgánico Cía. Ltda.
('d2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'VO-CAF-001', 'Café Orgánico de Altura 500g', 'Café', 14.50, 42),
('d2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'VO-CHO-002', 'Chocolate Artesanal 70% Cacao', 'Confitería', 6.75, 60),
('d2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'VO-MIE-003', 'Miel Pura de Abeja Silvestre 1kg', 'Endulzantes', 18.00, 3),
('d2000004-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'VO-ACE-004', 'Aceite de Aguacate Extra Virgen 500ml', 'Despensa', 12.25, 18),
('d2000005-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222', 'VO-BOX-005', 'Caja Degustación Orgánica Premium', 'Regalos', 45.00, 9)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. SALES (3 ventas por empresa: 2 completadas + 1 anulada)
-- ----------------------------------------------------------------------------
INSERT INTO sales (id, tenant_id, customer_id, user_id, status, total, notes, created_at) VALUES
-- Ventas TecnoAndina S.A.
(
    'e1000001-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'c1000001-0000-4000-8000-000000000001',
    'a1000001-0000-4000-8000-000000000001',
    'completed',
    2470.00,
    'Equipamiento sucursal norte — pago por transferencia',
    now() - interval '2 days'
),
(
    'e1000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'c1000002-0000-4000-8000-000000000002',
    'a1000003-0000-4000-8000-000000000003',
    'completed',
    1290.00,
    'Renovación POS y licencias',
    now() - interval '3 hours'
),
(
    'e1000003-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    'c1000004-0000-4000-8000-000000000004',
    'a1000002-0000-4000-8000-000000000002',
    'cancelled',
    330.00,
    'Pedido duplicado — anulado con reposición de stock',
    now() - interval '1 day'
),
-- Ventas VerdeOrgánico Cía. Ltda.
(
    'e2000001-0000-4000-8000-000000000001',
    '22222222-2222-4222-8222-222222222222',
    'c2000001-0000-4000-8000-000000000001',
    'b2000001-0000-4000-8000-000000000001',
    'completed',
    212.50,
    'Despacho semanal de café y chocolate',
    now() - interval '2 days'
),
(
    'e2000002-0000-4000-8000-000000000002',
    '22222222-2222-4222-8222-222222222222',
    'c2000002-0000-4000-8000-000000000002',
    'b2000003-0000-4000-8000-000000000003',
    'completed',
    225.00,
    'Pedido promocional cajas degustación y miel',
    now() - interval '2 hours'
),
(
    'e2000003-0000-4000-8000-000000000003',
    '22222222-2222-4222-8222-222222222222',
    'c2000003-0000-4000-8000-000000000003',
    'b2000002-0000-4000-8000-000000000002',
    'cancelled',
    73.50,
    'Cambio de fecha de entrega — anulado',
    now() - interval '1 day'
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. SALE_ITEMS (detalle exacto de ítems por cada venta)
-- ----------------------------------------------------------------------------
INSERT INTO sale_items (id, tenant_id, sale_id, product_id, product_name, product_sku, quantity, unit_price, subtotal) VALUES
-- Ítems ventas TecnoAndina S.A.
('f1000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'e1000001-0000-4000-8000-000000000001', 'd1000001-0000-4000-8000-000000000001', 'Laptop Empresarial Pro 14"', 'TA-LAP-001', 2, 1150.00, 2300.00),
('f1000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'e1000001-0000-4000-8000-000000000001', 'd1000003-0000-4000-8000-000000000003', 'Lector Código de Barras 2D USB', 'TA-SCN-003', 2, 85.00, 170.00),
('f1000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'e1000002-0000-4000-8000-000000000002', 'd1000002-0000-4000-8000-000000000002', 'Terminal Punto de Venta Táctil', 'TA-POS-002', 2, 480.00, 960.00),
('f1000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'e1000002-0000-4000-8000-000000000002', 'd1000004-0000-4000-8000-000000000004', 'Impresora Térmica 80mm WiFi', 'TA-PRT-004', 2, 165.00, 330.00),
('f1000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'e1000003-0000-4000-8000-000000000003', 'd1000004-0000-4000-8000-000000000004', 'Impresora Térmica 80mm WiFi', 'TA-PRT-004', 2, 165.00, 330.00),
-- Ítems ventas VerdeOrgánico Cía. Ltda.
('f2000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'e2000001-0000-4000-8000-000000000001', 'd2000001-0000-4000-8000-000000000001', 'Café Orgánico de Altura 500g', 'VO-CAF-001', 10, 14.50, 145.00),
('f2000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'e2000001-0000-4000-8000-000000000001', 'd2000002-0000-4000-8000-000000000002', 'Chocolate Artesanal 70% Cacao', 'VO-CHO-002', 10, 6.75, 67.50),
('f2000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'e2000002-0000-4000-8000-000000000002', 'd2000005-0000-4000-8000-000000000005', 'Caja Degustación Orgánica Premium', 'VO-BOX-005', 3, 45.00, 135.00),
('f2000004-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'e2000002-0000-4000-8000-000000000002', 'd2000003-0000-4000-8000-000000000003', 'Miel Pura de Abeja Silvestre 1kg', 'VO-MIE-003', 5, 18.00, 90.00),
('f2000005-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222', 'e2000003-0000-4000-8000-000000000003', 'd2000004-0000-4000-8000-000000000004', 'Aceite de Aguacate Extra Virgen 500ml', 'VO-ACE-004', 6, 12.25, 73.50)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. INVENTORY_MOVEMENTS (kardex auditado consistente con el stock final)
-- ----------------------------------------------------------------------------
INSERT INTO inventory_movements (id, tenant_id, product_id, user_id, movement_type, quantity, previous_stock, new_stock, reason, created_at) VALUES
-- Movimientos TecnoAndina S.A.
('91000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'd1000001-0000-4000-8000-000000000001', 'a1000001-0000-4000-8000-000000000001', 'in', 14, 0, 14, 'Stock inicial de apertura', now() - interval '5 days'),
('91000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'd1000001-0000-4000-8000-000000000001', 'a1000001-0000-4000-8000-000000000001', 'sale', 2, 14, 12, 'Venta e1000001-0000-4000-8000-000000000001', now() - interval '2 days'),
('91000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'd1000002-0000-4000-8000-000000000002', 'a1000002-0000-4000-8000-000000000002', 'in', 10, 0, 10, 'Importación lote Q4', now() - interval '4 days'),
('91000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'd1000002-0000-4000-8000-000000000002', 'a1000003-0000-4000-8000-000000000003', 'sale', 2, 10, 8, 'Venta e1000002-0000-4000-8000-000000000002', now() - interval '3 hours'),
('91000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'd1000004-0000-4000-8000-000000000004', 'a1000002-0000-4000-8000-000000000002', 'in', 6, 0, 6, 'Compra proveedor local', now() - interval '4 days'),
('91000006-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'd1000004-0000-4000-8000-000000000004', 'a1000002-0000-4000-8000-000000000002', 'in', 2, 4, 6, 'Anulación de venta e1000003-0000-4000-8000-000000000003', now() - interval '20 hours'),
('91000007-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'd1000004-0000-4000-8000-000000000004', 'a1000003-0000-4000-8000-000000000003', 'sale', 2, 6, 4, 'Venta e1000002-0000-4000-8000-000000000002', now() - interval '3 hours'),
-- Movimientos VerdeOrgánico Cía. Ltda.
('92000001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'd2000001-0000-4000-8000-000000000001', 'b2000001-0000-4000-8000-000000000001', 'in', 52, 0, 52, 'Cosecha lote diciembre', now() - interval '5 days'),
('92000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'd2000001-0000-4000-8000-000000000001', 'b2000001-0000-4000-8000-000000000001', 'sale', 10, 52, 42, 'Venta e2000001-0000-4000-8000-000000000001', now() - interval '2 days'),
('92000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'd2000003-0000-4000-8000-000000000003', 'b2000002-0000-4000-8000-000000000002', 'in', 8, 0, 8, 'Recepción apiario sierra', now() - interval '4 days'),
('92000004-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'd2000003-0000-4000-8000-000000000003', 'b2000003-0000-4000-8000-000000000003', 'sale', 5, 8, 3, 'Venta e2000002-0000-4000-8000-000000000002', now() - interval '2 hours'),
('92000005-0000-4000-8000-000000000005', '22222222-2222-4222-8222-222222222222', 'd2000005-0000-4000-8000-000000000005', 'b2000001-0000-4000-8000-000000000001', 'in', 12, 0, 12, 'Armado cajas navideñas', now() - interval '3 days'),
('92000006-0000-4000-8000-000000000006', '22222222-2222-4222-8222-222222222222', 'd2000005-0000-4000-8000-000000000005', 'b2000003-0000-4000-8000-000000000003', 'sale', 3, 12, 9, 'Venta e2000002-0000-4000-8000-000000000002', now() - interval '2 hours'),
('92000007-0000-4000-8000-000000000007', '22222222-2222-4222-8222-222222222222', 'd2000004-0000-4000-8000-000000000004', 'b2000002-0000-4000-8000-000000000002', 'adjustment', 18, 19, 18, 'Conteo físico mensual (1 frasco dañado)', now() - interval '12 hours')
ON CONFLICT (id) DO NOTHING;

COMMIT;
