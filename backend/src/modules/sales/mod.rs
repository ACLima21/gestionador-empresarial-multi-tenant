mod handlers;
pub mod models;
pub mod service;

use crate::state::AppState;
use axum::{
    routing::{get, post},
    Router,
};

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/", get(handlers::list).post(handlers::create))
        .route("/summary", get(handlers::summary))
        .route("/{id}", get(handlers::get_one))
        .route("/{id}/cancel", post(handlers::cancel))
}
