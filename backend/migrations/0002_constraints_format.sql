ALTER TABLE tenants
    ADD CONSTRAINT tenants_subdomain_check
        CHECK (length(subdomain) BETWEEN 3 AND 30 AND subdomain ~ '^[a-z0-9][a-z0-9-]*[a-z0-9]$');

ALTER TABLE tenants
    ADD CONSTRAINT tenants_name_check
        CHECK (length(trim(name)) > 0);

ALTER TABLE users
    ADD CONSTRAINT users_fullname_check
        CHECK (length(trim(full_name)) > 0);
