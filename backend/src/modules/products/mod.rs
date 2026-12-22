mod handlers;
pub mod models;
pub mod service;

use crate::state::AppState;
use axum::{routing::get, Router};

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/", get(handlers::list).post(handlers::create))
        .route(
            "/{id}",
            get(handlers::get_one)
                .patch(handlers::update)
                .delete(handlers::remove),
        )
}
