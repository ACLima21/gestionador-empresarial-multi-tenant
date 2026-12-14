BEGIN;

DO $$
DECLARE
    _tid UUID;
    _uid UUID;
    _uid2 UUID;
BEGIN

    INSERT INTO tenants (name, subdomain) VALUES ('Empresa Verify', 'verify-tenant-ok')
    RETURNING id INTO _tid;

    INSERT INTO users (email, password_hash, full_name)
    VALUES ('verify@test.com', 'hash', 'Usuario Verify')
    RETURNING id INTO _uid;

    INSERT INTO memberships (user_id, tenant_id, role) VALUES (_uid, _tid, 'admin');

    BEGIN
        INSERT INTO memberships (user_id, tenant_id, role) VALUES (_uid, _tid, 'rol_invalido');
        RAISE EXCEPTION 'FALLO: rol invalido no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: rol invalido rechazado';
    END;

    BEGIN
        INSERT INTO tenants (name, subdomain, plan) VALUES ('Otra', 'sub-plan-invalido', 'gratis');
        RAISE EXCEPTION 'FALLO: plan invalido no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: plan invalido rechazado';
    END;

    BEGIN
        INSERT INTO tenants (name, subdomain, status)
        VALUES ('Otra', 'sub-status-invalido', 'inactivo');
        RAISE EXCEPTION 'FALLO: status invalido no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: status invalido rechazado';
    END;

    BEGIN
        INSERT INTO tenants (name, subdomain) VALUES ('   ', 'sub-nombre-vacio');
        RAISE EXCEPTION 'FALLO: nombre de empresa vacio no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: nombre de empresa vacio rechazado';
    END;

    BEGIN
        INSERT INTO tenants (name, subdomain) VALUES ('Otra', '-mal-formato-');
        RAISE EXCEPTION 'FALLO: subdomain con formato invalido no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: subdomain con formato invalido rechazado';
    END;

    BEGIN
        INSERT INTO users (email, password_hash, full_name)
        VALUES ('vacio@test.com', 'hash', '   ');
        RAISE EXCEPTION 'FALLO: full_name vacio no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: full_name vacio rechazado';
    END;

    BEGIN
        INSERT INTO users (email, password_hash, full_name)
        VALUES ('MAYUSCULAS@TEST.COM', 'hash', 'Usuario');
        RAISE EXCEPTION 'FALLO: email con mayusculas no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: email con mayusculas rechazado';
    END;

    BEGIN
        INSERT INTO tenants (name, subdomain) VALUES ('Dup Sub', 'verify-tenant-ok');
        RAISE EXCEPTION 'FALLO: subdomain duplicado no fue rechazado';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: subdomain duplicado rechazado';
    END;

    BEGIN
        INSERT INTO users (email, password_hash, full_name)
        VALUES ('verify@test.com', 'hash', 'Duplicado');
        RAISE EXCEPTION 'FALLO: email duplicado no fue rechazado';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: email duplicado rechazado';
    END;

    INSERT INTO products (tenant_id, sku, name, price)
    VALUES (_tid, 'SKU-001', 'Producto A', 10.00);

    BEGIN
        INSERT INTO products (tenant_id, sku, name, price)
        VALUES (_tid, 'SKU-001', 'Producto Dup', 5.00);
        RAISE EXCEPTION 'FALLO: SKU duplicado en mismo tenant no fue rechazado';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: SKU duplicado en mismo tenant rechazado';
    END;

    DECLARE
        _tid2 UUID;
    BEGIN
        INSERT INTO tenants (name, subdomain) VALUES ('Empresa B Verify', 'verify-tenant-b')
        RETURNING id INTO _tid2;

        INSERT INTO products (tenant_id, sku, name, price)
        VALUES (_tid2, 'SKU-001', 'Mismo SKU en otro tenant', 7.00);
        RAISE NOTICE 'OK: mismo SKU en tenant diferente permitido';
    END;

    BEGIN
        INSERT INTO memberships (user_id, tenant_id, role) VALUES (_uid, _tid, 'manager');
        RAISE EXCEPTION 'FALLO: membresia duplicada no fue rechazada';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: membresia duplicada rechazada';
    END;

    BEGIN
        INSERT INTO memberships (user_id, tenant_id, role)
        VALUES (gen_random_uuid(), _tid, 'operator');
        RAISE EXCEPTION 'FALLO: FK de usuario inexistente no fue rechazada';
    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE 'OK: FK usuario inexistente rechazada';
    END;

    BEGIN
        INSERT INTO products (tenant_id, sku, name, price)
        VALUES (_tid, 'SKU-NEG', 'Precio negativo', -1.00);
        RAISE EXCEPTION 'FALLO: precio negativo no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: precio negativo rechazado';
    END;

    BEGIN
        INSERT INTO products (tenant_id, sku, name, price, stock)
        VALUES (_tid, 'SKU-STOCK', 'Stock negativo', 1.00, -5);
        RAISE EXCEPTION 'FALLO: stock negativo no fue rechazado';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK: stock negativo rechazado';
    END;

    INSERT INTO users (email, password_hash, full_name)
    VALUES ('cascade@test.com', 'hash', 'Usuario Cascade')
    RETURNING id INTO _uid2;

    INSERT INTO memberships (user_id, tenant_id, role) VALUES (_uid2, _tid, 'operator');
    INSERT INTO customers (tenant_id, name) VALUES (_tid, 'Cliente Cascade');
    INSERT INTO products (tenant_id, sku, name, price) VALUES (_tid, 'SKU-CAS', 'Producto Cascade', 1.00);

    DELETE FROM tenants WHERE id = _tid;

    IF EXISTS (SELECT 1 FROM memberships WHERE tenant_id = _tid) THEN
        RAISE EXCEPTION 'FALLO: memberships no eliminadas en cascada';
    END IF;
    IF EXISTS (SELECT 1 FROM customers WHERE tenant_id = _tid) THEN
        RAISE EXCEPTION 'FALLO: customers no eliminados en cascada';
    END IF;
    IF EXISTS (SELECT 1 FROM products WHERE tenant_id = _tid) THEN
        RAISE EXCEPTION 'FALLO: products no eliminados en cascada';
    END IF;
    RAISE NOTICE 'OK: borrar tenant elimina en cascada memberships, customers y products';

END;
$$;

ROLLBACK;
