//! Integration tests for the gestionador-backend API.
//! Requires DATABASE_URL pointing to a PostgreSQL instance where the user
//! can create databases (sqlx::test spins up a fresh DB per test).

use axum::http::{header, Method, StatusCode};
use gestionador_backend::{config::Config, routes::build_router, state::AppState};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use sqlx::PgPool;
use tower::ServiceExt;

// ── helpers ──────────────────────────────────────────────────────────────────

fn test_config() -> Config {
    Config {
        database_url: std::env::var("DATABASE_URL").unwrap_or_else(|_| {
            "postgres://gestionador:gestionador@127.0.0.1:5432/gestionador".into()
        }),
        jwt_secret: "test-secret-at-least-32-characters-long!".into(),
        jwt_ttl_hours: 8,
        port: 8080,
        cors_origins: vec![],
    }
}

/// Fire a request at the router and return (status, parsed body).
async fn call(
    router: &axum::Router,
    method: Method,
    uri: &str,
    token: Option<&str>,
    tenant_id_header: Option<&str>,
    body: Option<Value>,
) -> (StatusCode, Value) {
    let mut builder = axum::http::Request::builder()
        .method(method)
        .uri(uri)
        .header(header::CONTENT_TYPE, "application/json");
    if let Some(t) = token {
        builder = builder.header(header::AUTHORIZATION, format!("Bearer {t}"));
    }
    if let Some(tid) = tenant_id_header {
        builder = builder.header("x-tenant-id", tid);
    }
    let body_bytes = body
        .map(|v| axum::body::Body::from(v.to_string()))
        .unwrap_or_else(axum::body::Body::empty);
    let req = builder.body(body_bytes).unwrap();

    let response = router.clone().oneshot(req).await.unwrap();
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    let parsed: Value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, parsed)
}

/// Register a new company and return the token.
async fn register(router: &axum::Router, company: &str, subdomain: &str, email: &str) -> String {
    let (status, body) = call(
        router,
        Method::POST,
        "/api/v1/auth/register",
        None,
        None,
        Some(json!({
            "companyName": company,
            "subdomain": subdomain,
            "fullName": "Test Admin",
            "email": email,
            "password": "Password123!"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "register failed: {body}");
    body["data"]["token"].as_str().unwrap().to_owned()
}

/// Login and return the token.
async fn login(router: &axum::Router, email: &str, tenant_id: Option<&str>) -> (StatusCode, Value) {
    let mut payload = json!({ "email": email, "password": "Password123!" });
    if let Some(tid) = tenant_id {
        payload["tenantId"] = json!(tid);
    }
    call(
        router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(payload),
    )
    .await
}

// ── AUTENTICACIÓN ─────────────────────────────────────────────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_register_ok(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/register",
        None,
        None,
        Some(json!({
            "companyName": "ACME",
            "subdomain": "acme-test",
            "fullName": "Admin",
            "email": "admin@acme.test",
            "password": "Password123!"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    assert_eq!(body["status"], "success");
    assert!(body["data"]["token"].is_string());
    assert_eq!(body["data"]["user"]["role"], "admin");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_register_duplicate_subdomain(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    register(&router, "A", "dup-sub", "a@test.com").await;
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/register",
        None,
        None,
        Some(json!({
            "companyName": "B",
            "subdomain": "dup-sub",
            "fullName": "B",
            "email": "b@test.com",
            "password": "Password123!"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(body["status"], "error");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_register_duplicate_email(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    register(&router, "A", "sub-a", "same@test.com").await;
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/register",
        None,
        None,
        Some(json!({
            "companyName": "B",
            "subdomain": "sub-b",
            "fullName": "B",
            "email": "same@test.com",
            "password": "Password123!"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(body["status"], "error");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_login_ok(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    register(&router, "A", "login-ok", "u@login.test").await;
    let (status, body) = login(&router, "u@login.test", None).await;
    assert_eq!(status, StatusCode::OK);
    assert!(body["data"]["token"].is_string());
}

#[sqlx::test(migrations = "./migrations")]
async fn test_login_bad_password(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    register(&router, "A", "bad-pwd", "bad@test.com").await;
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({ "email": "bad@test.com", "password": "WrongPwd!" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["status"], "error");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_login_nonexistent_email(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({ "email": "nobody@test.com", "password": "Password123!" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["status"], "error");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_protected_route_no_token(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let (status, body) = call(&router, Method::GET, "/api/v1/products", None, None, None).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["status"], "error");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_x_tenant_id_without_token_is_still_401(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    // The header alone must not grant access
    let tid = uuid::Uuid::new_v4().to_string();
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        None,
        Some(&tid),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["status"], "error");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_tampered_token(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let token = register(&router, "A", "tamper", "t@t.test").await;
    let parts: Vec<&str> = token.split('.').collect();
    let tampered = format!("{}.{}x.{}", parts[0], parts[1], parts[2]);
    let (status, _) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tampered),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = "./migrations")]
async fn test_garbage_token(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let (status, _) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some("not.a.jwt"),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = "./migrations")]
async fn test_auth_me(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let token = register(&router, "A", "me-test", "me@test.com").await;
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/auth/me",
        Some(&token),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["data"]["email"], "me@test.com");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_logout_with_token(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let token = register(&router, "A", "logout-ok", "logout@test.com").await;
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/logout",
        Some(&token),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["status"], "success");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_logout_without_token(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/logout",
        None,
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["status"], "error");
}

// ── AISLAMIENTO ───────────────────────────────────────────────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_isolation_product(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok_a = register(&router, "A", "iso-a", "isoa@test.com").await;
    let tok_b = register(&router, "B", "iso-b", "isob@test.com").await;

    // A creates a product
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&tok_a),
        None,
        Some(json!({ "sku": "P001", "name": "Product A", "price": 9.99 })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let prod_id = body["data"]["id"].as_str().unwrap().to_owned();

    // B cannot GET the product of A -> 404
    let (status, body) = call(
        &router,
        Method::GET,
        &format!("/api/v1/products/{prod_id}"),
        Some(&tok_b),
        None,
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::NOT_FOUND,
        "B GET product of A should be 404: {body}"
    );

    // B cannot PATCH the product of A -> 404
    let (status, body) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/products/{prod_id}"),
        Some(&tok_b),
        None,
        Some(json!({ "name": "hack" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::NOT_FOUND,
        "B PATCH product of A should be 404: {body}"
    );

    // B cannot DELETE the product of A -> 404
    let (status, body) = call(
        &router,
        Method::DELETE,
        &format!("/api/v1/products/{prod_id}"),
        Some(&tok_b),
        None,
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::NOT_FOUND,
        "B DELETE product of A should be 404: {body}"
    );

    // B listing sees 0 items
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok_b),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["data"]["items"].as_array().unwrap().len(), 0);
}

#[sqlx::test(migrations = "./migrations")]
async fn test_isolation_x_tenant_id_wrong(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok_a = register(&router, "A", "xt-a", "xta@test.com").await;
    let tok_b = register(&router, "B", "xt-b", "xtb@test.com").await;

    // Extract tenant_id of A from /auth/me
    let (_, me_body) = call(
        &router,
        Method::GET,
        "/api/v1/auth/me",
        Some(&tok_a),
        None,
        None,
    )
    .await;
    let tenant_a = me_body["data"]["tenantId"].as_str().unwrap().to_owned();

    // B uses X-Tenant-ID of A with its own token -> 403
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok_b),
        Some(&tenant_a),
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::FORBIDDEN,
        "wrong X-Tenant-ID should be 403: {body}"
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn test_isolation_x_tenant_id_not_uuid(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "xt-nouuid", "xtnouuid@test.com").await;
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok),
        Some("not-a-uuid"),
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::FORBIDDEN,
        "non-UUID X-Tenant-ID should be 403: {body}"
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn test_isolation_x_tenant_id_own(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "xt-own", "xtown@test.com").await;
    let (_, me) = call(
        &router,
        Method::GET,
        "/api/v1/auth/me",
        Some(&tok),
        None,
        None,
    )
    .await;
    let own_tid = me["data"]["tenantId"].as_str().unwrap().to_owned();

    // X-Tenant-ID equal to own -> 200
    let (status, _) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok),
        Some(&own_tid),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    // No header -> 200
    let (status, _) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
}

#[sqlx::test(migrations = "./migrations")]
async fn test_isolation_customer(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok_a = register(&router, "A", "cust-a", "custa@test.com").await;
    let tok_b = register(&router, "B", "cust-b", "custb@test.com").await;

    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/customers",
        Some(&tok_a),
        None,
        Some(json!({ "name": "Customer A", "email": "ca@test.com" })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let cust_id = body["data"]["id"].as_str().unwrap().to_owned();

    // B cannot GET customer of A -> 404
    let (status, body) = call(
        &router,
        Method::GET,
        &format!("/api/v1/customers/{cust_id}"),
        Some(&tok_b),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND, "B GET customer of A: {body}");

    // B cannot PATCH customer of A -> 404
    let (status, body) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/customers/{cust_id}"),
        Some(&tok_b),
        None,
        Some(json!({ "name": "hacked" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::NOT_FOUND,
        "B PATCH customer of A: {body}"
    );

    // B cannot DELETE customer of A -> 404
    let (status, body) = call(
        &router,
        Method::DELETE,
        &format!("/api/v1/customers/{cust_id}"),
        Some(&tok_b),
        None,
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::NOT_FOUND,
        "B DELETE customer of A: {body}"
    );

    // B listing sees 0 customers
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/customers",
        Some(&tok_b),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "B list customers: {body}");
    assert_eq!(
        body["data"]["items"].as_array().unwrap().len(),
        0,
        "B should see 0 customers: {body}"
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn test_sku_duplicate_same_tenant(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "sku-dup", "skudup@test.com").await;
    let _ = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&tok),
        None,
        Some(json!({ "sku": "DUPSKU", "name": "P1", "price": 1 })),
    )
    .await;
    let (status, _) = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&tok),
        None,
        Some(json!({ "sku": "DUPSKU", "name": "P2", "price": 2 })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);
}

#[sqlx::test(migrations = "./migrations")]
async fn test_sku_duplicate_different_tenant_ok(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok_a = register(&router, "A", "sku-a2", "skua2@test.com").await;
    let tok_b = register(&router, "B", "sku-b2", "skub2@test.com").await;
    let _ = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&tok_a),
        None,
        Some(json!({ "sku": "SHARED", "name": "P1", "price": 1 })),
    )
    .await;
    let (status, _) = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&tok_b),
        None,
        Some(json!({ "sku": "SHARED", "name": "P2", "price": 2 })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
}

// ── ROLES ─────────────────────────────────────────────────────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_roles(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let admin_tok = register(&router, "A", "roles-a", "admin@roles.test").await;

    // Admin creates operator
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/users",
        Some(&admin_tok),
        None,
        Some(json!({
            "email": "op@roles.test",
            "fullName": "Operator",
            "password": "Password123!",
            "role": "operator"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "admin create user: {body}");

    let (_, login_body) = login(&router, "op@roles.test", None).await;
    let op_tok = login_body["data"]["token"].as_str().unwrap().to_owned();

    // Operator cannot create product -> 403
    let (status, _) = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&op_tok),
        None,
        Some(json!({ "sku": "X", "name": "X", "price": 1 })),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // Operator cannot create customer and then delete it -> 403 on delete
    let (_, cbody) = call(
        &router,
        Method::POST,
        "/api/v1/customers",
        Some(&admin_tok),
        None,
        Some(json!({ "name": "C1", "email": "c1@test.com" })),
    )
    .await;
    let cust_id = cbody["data"]["id"].as_str().unwrap();
    let (status, _) = call(
        &router,
        Method::DELETE,
        &format!("/api/v1/customers/{cust_id}"),
        Some(&op_tok),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // Operator cannot PATCH /tenants/me -> 403
    let (status, _) = call(
        &router,
        Method::PATCH,
        "/api/v1/tenants/me",
        Some(&op_tok),
        None,
        Some(json!({ "name": "hack" })),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // Operator CAN list products -> 200
    let (status, _) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&op_tok),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    // Admin can PATCH /tenants/me -> 200
    let (status, _) = call(
        &router,
        Method::PATCH,
        "/api/v1/tenants/me",
        Some(&admin_tok),
        None,
        Some(json!({ "name": "New Name" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    // Admin cannot change own role -> 403
    let (_, me_body) = call(
        &router,
        Method::GET,
        "/api/v1/auth/me",
        Some(&admin_tok),
        None,
        None,
    )
    .await;
    let admin_id = me_body["data"]["id"].as_str().unwrap();
    let (status, _) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/users/{admin_id}"),
        Some(&admin_tok),
        None,
        Some(json!({ "role": "operator" })),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // Admin cannot delete themselves -> 403
    let (status, _) = call(
        &router,
        Method::DELETE,
        &format!("/api/v1/users/{admin_id}"),
        Some(&admin_tok),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN);
}

// ── CONTEXTO DE EMPRESA ───────────────────────────────────────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_multi_tenant_login(pool: PgPool) {
    let router = build_router(AppState::new(pool.clone(), test_config()));

    let tok_a = register(&router, "A", "mt-a", "mt@test.com").await;
    let _ = register(&router, "B", "mt-b", "mt2@test.com").await;

    // Get tenant IDs
    let (_, me_a) = call(
        &router,
        Method::GET,
        "/api/v1/auth/me",
        Some(&tok_a),
        None,
        None,
    )
    .await;
    let tid_a = me_a["data"]["tenantId"].as_str().unwrap().to_owned();

    // Insert second membership for the same user via SQL (admin of A also joins B as operator)
    let tid_b_row: (uuid::Uuid,) =
        sqlx::query_as("SELECT id FROM tenants WHERE subdomain = 'mt-b'")
            .fetch_one(&pool)
            .await
            .unwrap();
    let uid_a_row: (uuid::Uuid,) =
        sqlx::query_as("SELECT id FROM users WHERE email = 'mt@test.com'")
            .fetch_one(&pool)
            .await
            .unwrap();
    sqlx::query("INSERT INTO memberships (user_id, tenant_id, role) VALUES ($1, $2, 'operator')")
        .bind(uid_a_row.0)
        .bind(tid_b_row.0)
        .execute(&pool)
        .await
        .unwrap();

    // Login without tenantId -> 400 with list of 2 companies
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({ "email": "mt@test.com", "password": "Password123!" })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "should be 400: {body}");
    let list = body["data"]
        .as_array()
        .expect("data should be array of tenants");
    assert_eq!(list.len(), 2, "should have 2 tenants: {body}");

    // Create a product and a customer in A (before logging in as B)
    let (s, pb) = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&tok_a),
        None,
        Some(json!({ "sku": "MT-P1", "name": "Product of A", "price": 5.0 })),
    )
    .await;
    assert_eq!(s, StatusCode::CREATED, "A create product: {pb}");
    let prod_id_a = pb["data"]["id"].as_str().unwrap().to_owned();

    let (s, cb) = call(
        &router,
        Method::POST,
        "/api/v1/customers",
        Some(&tok_a),
        None,
        Some(json!({ "name": "Customer of A" })),
    )
    .await;
    assert_eq!(s, StatusCode::CREATED, "A create customer: {cb}");

    // Login with tenantId of B -> 200, role=operator
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({
            "email": "mt@test.com",
            "password": "Password123!",
            "tenantId": tid_b_row.0.to_string()
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "login with B tenantId: {body}");
    assert_eq!(body["data"]["user"]["role"], "operator");
    let tok_as_b = body["data"]["token"].as_str().unwrap().to_owned();

    // Token for B: products list is empty (does not see A's data)
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok_as_b),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "B list products: {body}");
    assert_eq!(
        body["data"]["items"].as_array().unwrap().len(),
        0,
        "B should see 0 products, got: {body}"
    );

    // Token for B: customers list is empty
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/customers",
        Some(&tok_as_b),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "B list customers: {body}");
    assert_eq!(
        body["data"]["items"].as_array().unwrap().len(),
        0,
        "B should see 0 customers, got: {body}"
    );

    // Token for B: cannot GET product of A by id -> 404
    let (status, body) = call(
        &router,
        Method::GET,
        &format!("/api/v1/products/{prod_id_a}"),
        Some(&tok_as_b),
        None,
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::NOT_FOUND,
        "B GET product of A should be 404: {body}"
    );

    // Login with tenantId of a company without membership -> 403
    let fake_tid = uuid::Uuid::new_v4().to_string();
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({
            "email": "mt@test.com",
            "password": "Password123!",
            "tenantId": fake_tid
        })),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "no membership: {body}");

    // GET /auth/tenants lists both, current=true for the one in the token
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/auth/tenants",
        Some(&tok_a), // token is for A
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let tenants_list = body["data"].as_array().unwrap();
    assert_eq!(tenants_list.len(), 2);
    let current_entries: Vec<_> = tenants_list
        .iter()
        .filter(|t| t["current"] == true)
        .collect();
    assert_eq!(current_entries.len(), 1);
    assert_eq!(current_entries[0]["id"], tid_a);

    // Token of A with X-Tenant-ID of B -> 403 (cannot switch tenant via header)
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok_a),
        Some(&tid_b_row.0.to_string()),
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::FORBIDDEN,
        "header cannot switch tenant: {body}"
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn test_suspended_tenant(pool: PgPool) {
    let router = build_router(AppState::new(pool.clone(), test_config()));

    // Register user with two companies
    let tok_a = register(&router, "A", "susp-a", "susp@test.com").await;
    let _ = register(&router, "B", "susp-b", "susp2@test.com").await; // different user, just to have B

    // Add user of A into B as operator via SQL
    let uid_row: (uuid::Uuid,) =
        sqlx::query_as("SELECT id FROM users WHERE email = 'susp@test.com'")
            .fetch_one(&pool)
            .await
            .unwrap();
    let tid_b_row: (uuid::Uuid,) =
        sqlx::query_as("SELECT id FROM tenants WHERE subdomain = 'susp-b'")
            .fetch_one(&pool)
            .await
            .unwrap();
    sqlx::query("INSERT INTO memberships (user_id, tenant_id, role) VALUES ($1, $2, 'operator')")
        .bind(uid_row.0)
        .bind(tid_b_row.0)
        .execute(&pool)
        .await
        .unwrap();

    // Before suspension: login without tenantId -> 400 (two active companies)
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({ "email": "susp@test.com", "password": "Password123!" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::BAD_REQUEST,
        "two tenants, no tenantId: {body}"
    );
    assert_eq!(
        body["data"].as_array().unwrap().len(),
        2,
        "should list 2 tenants: {body}"
    );

    // Suspend company B via SQL
    sqlx::query("UPDATE tenants SET status = 'suspended' WHERE subdomain = 'susp-b'")
        .execute(&pool)
        .await
        .unwrap();

    // GET /auth/tenants for the user (using token for A) -> lists only A
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/auth/tenants",
        Some(&tok_a),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "auth/tenants after suspend: {body}");
    let tenant_list = body["data"].as_array().unwrap();
    assert_eq!(
        tenant_list.len(),
        1,
        "should list only 1 active tenant: {body}"
    );
    assert_eq!(
        tenant_list[0]["subdomain"], "susp-a",
        "active tenant should be susp-a: {body}"
    );

    // Login without tenantId: only one active company -> 200 (no disambiguation needed)
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({ "email": "susp@test.com", "password": "Password123!" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::OK,
        "single active tenant, login should be 200: {body}"
    );
    assert!(
        body["data"]["token"].is_string(),
        "should return token: {body}"
    );

    // Login with the tenantId of the suspended company -> 403
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({
            "email": "susp@test.com",
            "password": "Password123!",
            "tenantId": tid_b_row.0.to_string()
        })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::FORBIDDEN,
        "suspended tenantId login: {body}"
    );

    // Existing token for A: requests still work (A is active)
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok_a),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "token for A still works: {body}");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_inactive_user(pool: PgPool) {
    let router = build_router(AppState::new(pool.clone(), test_config()));
    let tok = register(&router, "A", "inact-a", "inact@test.com").await;

    // Deactivate the user
    sqlx::query("UPDATE users SET is_active = false WHERE email = 'inact@test.com'")
        .execute(&pool)
        .await
        .unwrap();

    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "inactive user: {body}");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_deleted_membership(pool: PgPool) {
    let router = build_router(AppState::new(pool.clone(), test_config()));
    let tok = register(&router, "A", "delmem-a", "delmem@test.com").await;

    let (_, me) = call(
        &router,
        Method::GET,
        "/api/v1/auth/me",
        Some(&tok),
        None,
        None,
    )
    .await;
    let uid = me["data"]["id"].as_str().unwrap();
    let tid = me["data"]["tenantId"].as_str().unwrap();

    // Delete the membership
    sqlx::query("DELETE FROM memberships WHERE user_id = $1 AND tenant_id = $2")
        .bind(uuid::Uuid::parse_str(uid).unwrap())
        .bind(uuid::Uuid::parse_str(tid).unwrap())
        .execute(&pool)
        .await
        .unwrap();

    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&tok),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "deleted membership: {body}");
}

// ── VALIDACIÓN ────────────────────────────────────────────────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_invalid_path_uuid(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "val-a", "val@test.com").await;
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products/not-a-uuid",
        Some(&tok),
        None,
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::BAD_REQUEST,
        "invalid uuid in path: {body}"
    );
    assert_eq!(
        body["status"], "error",
        "must be JSON error contract: {body}"
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn test_invalid_query_param(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "qval-a", "qval@test.com").await;
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products?page=abc",
        Some(&tok),
        None,
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::BAD_REQUEST,
        "invalid query param: {body}"
    );
    assert_eq!(
        body["status"], "error",
        "must be JSON error contract: {body}"
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn test_broken_json_body(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "bjson-a", "bjson@test.com").await;

    let req = axum::http::Request::builder()
        .method(Method::POST)
        .uri("/api/v1/customers")
        .header(header::CONTENT_TYPE, "application/json")
        .header(header::AUTHORIZATION, format!("Bearer {tok}"))
        .body(axum::body::Body::from("{broken json"))
        .unwrap();
    let response = router.oneshot(req).await.unwrap();
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    let body: Value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    assert_eq!(status, StatusCode::BAD_REQUEST, "broken JSON: {body}");
    assert_eq!(body["status"], "error", "must be JSON contract: {body}");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_page_overflow_does_not_panic(pool: PgPool) {
    // ?page=i64::MAX must not cause an arithmetic overflow (500).
    // paginate() now clamps page to [1, 1_000_000], so the response must be 200.
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "pgof-a", "pgof@test.com").await;
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/customers?page=9223372036854775807",
        Some(&tok),
        None,
        None,
    )
    .await;
    assert_ne!(
        status,
        StatusCode::INTERNAL_SERVER_ERROR,
        "overflow caused 500: {body}"
    );
    assert_eq!(
        status,
        StatusCode::OK,
        "expected 200 for large page value: {body}"
    );
}

// ── TAREA 2b: borrar campos opcionales de customer con PATCH ─────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_customer_patch_clear_nullable_fields(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "nullpatch-a", "nullpatch@test.com").await;

    // Crear cliente con email y phone
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/customers",
        Some(&tok),
        None,
        Some(json!({ "name": "Cliente Nullable", "email": "cn@test.com", "phone": "0999" })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create: {body}");
    let cid = body["data"]["id"].as_str().unwrap().to_owned();
    assert_eq!(body["data"]["email"], "cn@test.com");
    assert_eq!(body["data"]["phone"], "0999");

    // PATCH: borrar email con null explícito, dejar phone sin tocar
    let (status, body) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/customers/{cid}"),
        Some(&tok),
        None,
        Some(json!({ "email": null })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "patch clear email: {body}");
    assert!(
        body["data"]["email"].is_null(),
        "email should be null: {body}"
    );
    assert_eq!(body["data"]["phone"], "0999", "phone unchanged: {body}");

    // PATCH: borrar phone con null explícito
    let (status, body) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/customers/{cid}"),
        Some(&tok),
        None,
        Some(json!({ "phone": null })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "patch clear phone: {body}");
    assert!(
        body["data"]["phone"].is_null(),
        "phone should be null: {body}"
    );

    // PATCH: actualizar email a nuevo valor (no null)
    let (status, body) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/customers/{cid}"),
        Some(&tok),
        None,
        Some(json!({ "email": "nuevo@test.com" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "patch update email: {body}");
    assert_eq!(
        body["data"]["email"], "nuevo@test.com",
        "email updated: {body}"
    );

    // PATCH: omitir email → debe conservar el valor actual
    let (status, body) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/customers/{cid}"),
        Some(&tok),
        None,
        Some(json!({ "name": "Nombre Nuevo" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "patch name only: {body}");
    assert_eq!(body["data"]["name"], "Nombre Nuevo");
    assert_eq!(
        body["data"]["email"], "nuevo@test.com",
        "email preserved: {body}"
    );
}

// ── TAREA 2c: 405 Method Not Allowed en JSON ──────────────────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_method_not_allowed_returns_json(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok = register(&router, "A", "mna-a", "mna@test.com").await;

    // DELETE /api/v1/health no existe (GET only) → 405
    let (status, body) = call(
        &router,
        Method::DELETE,
        "/api/v1/health",
        Some(&tok),
        None,
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::METHOD_NOT_ALLOWED,
        "should be 405: {body}"
    );
    assert_eq!(
        body["status"], "error",
        "must be JSON error contract: {body}"
    );
    assert_eq!(body["code"], 405, "code field: {body}");
}

// ── TAREA 4 extra: usuario inactivo no puede hacer login ─────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_login_inactive_user(pool: PgPool) {
    let router = build_router(AppState::new(pool.clone(), test_config()));
    register(&router, "A", "inactive-login", "inlog@test.com").await;

    sqlx::query("UPDATE users SET is_active = false WHERE email = 'inlog@test.com'")
        .execute(&pool)
        .await
        .unwrap();

    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/auth/login",
        None,
        None,
        Some(json!({ "email": "inlog@test.com", "password": "Password123!" })),
    )
    .await;
    // Inactive user must get the same generic 401 as wrong password (no info leak)
    assert_eq!(status, StatusCode::UNAUTHORIZED, "inactive user: {body}");
    assert_eq!(body["status"], "error");
    assert_eq!(
        body["message"], "Credenciales inválidas",
        "must use generic message: {body}"
    );
}

// ── TAREA 1: permisos de manager ─────────────────────────────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_manager_permissions(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let admin_tok = register(&router, "A", "mgr-a", "admin@mgr.test").await;

    // Admin crea usuario con rol manager
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/users",
        Some(&admin_tok),
        None,
        Some(json!({
            "email": "mgr@mgr.test",
            "fullName": "Manager",
            "password": "Password123!",
            "role": "manager"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "crear manager: {body}");

    let (_, login_body) = login(&router, "mgr@mgr.test", None).await;
    let mgr_tok = login_body["data"]["token"].as_str().unwrap().to_owned();

    // Manager puede crear producto → 201
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&mgr_tok),
        None,
        Some(json!({ "sku": "MGR-P1", "name": "Producto Manager", "price": 5.0 })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "manager crea producto: {body}");
    let prod_id = body["data"]["id"].as_str().unwrap().to_owned();

    // Manager puede editar producto → 200
    let (status, body) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/products/{prod_id}"),
        Some(&mgr_tok),
        None,
        Some(json!({ "name": "Editado por manager" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "manager edita producto: {body}");

    // Manager puede borrar producto → 200
    let (status, body) = call(
        &router,
        Method::DELETE,
        &format!("/api/v1/products/{prod_id}"),
        Some(&mgr_tok),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "manager borra producto: {body}");

    // Manager puede listar usuarios → 200
    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/users",
        Some(&mgr_tok),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "manager lista usuarios: {body}");

    // Manager NO puede hacer PATCH /tenants/me → 403
    let (status, body) = call(
        &router,
        Method::PATCH,
        "/api/v1/tenants/me",
        Some(&mgr_tok),
        None,
        Some(json!({ "name": "hack" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::FORBIDDEN,
        "manager no puede PATCH tenants/me: {body}"
    );

    // Manager NO puede crear usuarios → 403
    let (status, body) = call(
        &router,
        Method::POST,
        "/api/v1/users",
        Some(&mgr_tok),
        None,
        Some(json!({
            "email": "new@mgr.test",
            "fullName": "New",
            "password": "Password123!",
            "role": "operator"
        })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::FORBIDDEN,
        "manager no puede crear usuarios: {body}"
    );
}

// ── TAREA 1: operator no puede GET /users (403) ───────────────────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_operator_cannot_list_users(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let admin_tok = register(&router, "A", "op-users-a", "admin@opusers.test").await;

    let (status, _) = call(
        &router,
        Method::POST,
        "/api/v1/users",
        Some(&admin_tok),
        None,
        Some(json!({
            "email": "op@opusers.test",
            "fullName": "Op",
            "password": "Password123!",
            "role": "operator"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);

    let (_, login_body) = login(&router, "op@opusers.test", None).await;
    let op_tok = login_body["data"]["token"].as_str().unwrap().to_owned();

    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/users",
        Some(&op_tok),
        None,
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::FORBIDDEN,
        "operator no puede listar usuarios: {body}"
    );
}

// ── TAREA 1: cambiar rol de membresía de otro tenant no es posible ────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_cannot_change_role_of_other_tenant_user(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok_a = register(&router, "A", "xrole-a", "admin@xrole-a.test").await;
    let tok_b = register(&router, "B", "xrole-b", "admin@xrole-b.test").await;

    // Obtener ID del admin de B
    let (_, me_b) = call(
        &router,
        Method::GET,
        "/api/v1/auth/me",
        Some(&tok_b),
        None,
        None,
    )
    .await;
    let uid_b = me_b["data"]["id"].as_str().unwrap().to_owned();

    // Admin de A intenta cambiar el rol de un usuario que no pertenece a su tenant → 404
    let (status, body) = call(
        &router,
        Method::PATCH,
        &format!("/api/v1/users/{uid_b}"),
        Some(&tok_a),
        None,
        Some(json!({ "role": "operator" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::NOT_FOUND,
        "usuario de otro tenant no visible: {body}"
    );
}

// ── TAREA 2: JWT expirado → 401 JSON a través del router real ─────────────────

#[sqlx::test(migrations = "./migrations")]
async fn test_expired_token_returns_401_json(pool: PgPool) {
    use jsonwebtoken::{encode, EncodingKey, Header};
    use serde::Serialize;

    let router = build_router(AppState::new(pool, test_config()));

    #[derive(Serialize)]
    struct Claims {
        sub: uuid::Uuid,
        tenant_id: uuid::Uuid,
        iat: i64,
        exp: i64,
    }

    let now = chrono::Utc::now().timestamp();
    let claims = Claims {
        sub: uuid::Uuid::new_v4(),
        tenant_id: uuid::Uuid::new_v4(),
        iat: now - 7200,
        exp: now - 3600, // expiró hace 1 hora
    };
    let expired_token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(b"test-secret-at-least-32-characters-long!"),
    )
    .unwrap();

    let (status, body) = call(
        &router,
        Method::GET,
        "/api/v1/products",
        Some(&expired_token),
        None,
        None,
    )
    .await;

    assert_eq!(status, StatusCode::UNAUTHORIZED, "token expirado: {body}");
    assert_eq!(body["status"], "error", "debe ser JSON de error: {body}");
    assert_eq!(body["code"], 401, "code debe ser 401: {body}");
}

// ── FASE 4: inventario, ventas, anulación, switch-tenant y aislamiento ────────

#[sqlx::test(migrations = "./migrations")]
async fn test_inventory_movements_and_tenant_isolation(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok_a = register(&router, "Inv A", "inv-a", "admin@inv-a.test").await;
    let tok_b = register(&router, "Inv B", "inv-b", "admin@inv-b.test").await;

    let (st, created) = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&tok_a),
        None,
        Some(json!({ "sku": "INV-1", "name": "Mouse", "price": 25.0, "stock": 10 })),
    )
    .await;
    assert_eq!(st, StatusCode::CREATED, "{created}");
    let prod_id = created["data"]["id"].as_str().unwrap().to_owned();

    // Entrada de 5 unidades → stock 15
    let (st, mv_in) = call(
        &router,
        Method::POST,
        "/api/v1/inventory/movements",
        Some(&tok_a),
        None,
        Some(json!({
            "productId": prod_id,
            "movementType": "in",
            "quantity": 5,
            "reason": "Compra proveedor"
        })),
    )
    .await;
    assert_eq!(st, StatusCode::CREATED, "{mv_in}");
    assert_eq!(mv_in["data"]["previousStock"], 10);
    assert_eq!(mv_in["data"]["newStock"], 15);

    // Salida mayor al stock → 400
    let (st, bad_out) = call(
        &router,
        Method::POST,
        "/api/v1/inventory/movements",
        Some(&tok_a),
        None,
        Some(json!({
            "productId": prod_id,
            "movementType": "out",
            "quantity": 50
        })),
    )
    .await;
    assert_eq!(st, StatusCode::BAD_REQUEST, "{bad_out}");

    // Tenant B no puede registrar movimientos sobre el producto de Tenant A → 404
    let (st, cross) = call(
        &router,
        Method::POST,
        "/api/v1/inventory/movements",
        Some(&tok_b),
        None,
        Some(json!({
            "productId": prod_id,
            "movementType": "in",
            "quantity": 1
        })),
    )
    .await;
    assert_eq!(st, StatusCode::NOT_FOUND, "{cross}");
}

#[sqlx::test(migrations = "./migrations")]
async fn test_sales_lifecycle_stock_deduction_cancel_and_isolation(pool: PgPool) {
    let router = build_router(AppState::new(pool, test_config()));
    let tok_a = register(&router, "Sale A", "sale-a", "admin@sale-a.test").await;
    let tok_b = register(&router, "Sale B", "sale-b", "admin@sale-b.test").await;

    let (_, cust) = call(
        &router,
        Method::POST,
        "/api/v1/customers",
        Some(&tok_a),
        None,
        Some(json!({ "name": "Cliente Uno" })),
    )
    .await;
    let cust_id = cust["data"]["id"].as_str().unwrap().to_owned();

    let (_, prod) = call(
        &router,
        Method::POST,
        "/api/v1/products",
        Some(&tok_a),
        None,
        Some(json!({ "sku": "SAL-1", "name": "Teclado", "price": 50.0, "stock": 10 })),
    )
    .await;
    let prod_id = prod["data"]["id"].as_str().unwrap().to_owned();

    // Crear venta de 3 unidades → total 150, stock queda en 7
    let (st, sale) = call(
        &router,
        Method::POST,
        "/api/v1/sales",
        Some(&tok_a),
        None,
        Some(json!({
            "customerId": cust_id,
            "notes": "Venta contado",
            "items": [{ "productId": prod_id, "quantity": 3 }]
        })),
    )
    .await;
    assert_eq!(st, StatusCode::CREATED, "{sale}");
    let sale_id = sale["data"]["id"].as_str().unwrap().to_owned();
    assert_eq!(sale["data"]["status"], "completed");

    let (_, prod_after) = call(
        &router,
        Method::GET,
        &format!("/api/v1/products/{prod_id}"),
        Some(&tok_a),
        None,
        None,
    )
    .await;
    assert_eq!(prod_after["data"]["stock"], 7);

    // Tenant B no puede ver ni anular la venta de Tenant A → 404
    let (st, _) = call(
        &router,
        Method::GET,
        &format!("/api/v1/sales/{sale_id}"),
        Some(&tok_b),
        None,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::NOT_FOUND);

    // Tenant B no puede crear venta usando producto de Tenant A → 404
    let (st, _) = call(
        &router,
        Method::POST,
        "/api/v1/sales",
        Some(&tok_b),
        None,
        Some(json!({ "items": [{ "productId": prod_id, "quantity": 1 }] })),
    )
    .await;
    assert_eq!(st, StatusCode::NOT_FOUND);

    // Anular venta restaura stock a 10
    let (st, cancelled) = call(
        &router,
        Method::POST,
        &format!("/api/v1/sales/{sale_id}/cancel"),
        Some(&tok_a),
        None,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK, "{cancelled}");
    assert_eq!(cancelled["data"]["status"], "cancelled");

    let (_, prod_restored) = call(
        &router,
        Method::GET,
        &format!("/api/v1/products/{prod_id}"),
        Some(&tok_a),
        None,
        None,
    )
    .await;
    assert_eq!(prod_restored["data"]["stock"], 10);
}

#[sqlx::test(migrations = "./migrations")]
async fn test_switch_tenant_requires_membership(pool: PgPool) {
    let router = build_router(AppState::new(pool.clone(), test_config()));
    let tok_a = register(&router, "Sw A", "sw-a", "admin@sw-a.test").await;
    let tok_b = register(&router, "Sw B", "sw-b", "admin@sw-b.test").await;

    let (_, tenant_b) = call(
        &router,
        Method::GET,
        "/api/v1/tenants/me",
        Some(&tok_b),
        None,
        None,
    )
    .await;
    let tenant_b_id = tenant_b["data"]["id"].as_str().unwrap().to_owned();

    // Sin membresía en B → 403 Forbidden
    let (st, _) = call(
        &router,
        Method::POST,
        "/api/v1/auth/switch-tenant",
        Some(&tok_a),
        None,
        Some(json!({ "tenantId": tenant_b_id })),
    )
    .await;
    assert_eq!(st, StatusCode::FORBIDDEN);

    // Agregamos membresía en BD y ahora switch-tenant emite token válido para B
    let (_, me_a) = call(
        &router,
        Method::GET,
        "/api/v1/auth/me",
        Some(&tok_a),
        None,
        None,
    )
    .await;
    let user_a_id = uuid::Uuid::parse_str(me_a["data"]["id"].as_str().unwrap()).unwrap();
    let tid_b = uuid::Uuid::parse_str(&tenant_b_id).unwrap();

    sqlx::query("INSERT INTO memberships (user_id, tenant_id, role) VALUES ($1, $2, 'manager')")
        .bind(user_a_id)
        .bind(tid_b)
        .execute(&pool)
        .await
        .unwrap();

    let (st, switched) = call(
        &router,
        Method::POST,
        "/api/v1/auth/switch-tenant",
        Some(&tok_a),
        None,
        Some(json!({ "tenantId": tenant_b_id })),
    )
    .await;
    assert_eq!(st, StatusCode::OK, "{switched}");
    assert_eq!(switched["data"]["tenant"]["id"], tenant_b_id);
    assert_eq!(switched["data"]["user"]["role"], "manager");
}
