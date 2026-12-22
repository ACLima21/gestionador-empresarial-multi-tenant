mod handlers;
pub mod models;
pub mod service;

use crate::state::AppState;
use axum::{routing::get, Router};

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/me", get(handlers::get_me).patch(handlers::update_me))
        .route("/branding", get(handlers::get_branding))
}
