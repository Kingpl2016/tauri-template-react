//! Tauri command handlers organized by domain.
//!
//! Each submodule contains related commands and their helper functions.
//! Import specific commands via their submodule (e.g., `commands::preferences::load_preferences`).

pub mod notifications;
pub mod plugins;
pub mod preferences;
pub mod recovery;
pub mod startup;
pub mod workspace;

use crate::error::AppResult;

/// Offloads a blocking operation with custom error conversion onto Tauri's blocking pool.
pub(crate) async fn run_blocking_map<F, T, E, M>(f: F, map_join: M) -> Result<T, E>
where
    F: FnOnce() -> Result<T, E> + Send + 'static,
    T: Send + 'static,
    E: Send + 'static,
    M: FnOnce(tauri::Error) -> E,
{
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(map_join)?
}

/// Offloads a blocking `AppResult<T>` operation onto Tauri's blocking pool.
pub(crate) async fn run_blocking<F, T>(f: F) -> Result<T, String>
where
    F: FnOnce() -> AppResult<T> + Send + 'static,
    T: Send + 'static,
{
    run_blocking_map(
        || f().map_err(String::from),
        |e| format!("Background task failed: {e}"),
    )
    .await
}
