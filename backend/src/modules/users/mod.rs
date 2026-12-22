mod handlers;
pub mod models;
pub mod service;

use crate::state::AppState;
use axum::{
    routing::{get, patch},
    Router,
};

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/", get(handlers::list).post(handlers::create))
        .route(
            "/{id}",
            patch(handlers::change_role).delete(handlers::remove),
        )
}
