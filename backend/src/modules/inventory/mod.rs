mod handlers;
pub mod models;
pub mod service;

use crate::state::AppState;
use axum::{routing::get, Router};

pub fn routes() -> Router<AppState> {
    Router::new().route("/movements", get(handlers::list).post(handlers::create))
}
