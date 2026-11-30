//! Tauri commands for external plugin management, directory paths, and scoped KV storage.

use serde_json::Value;
use std::path::PathBuf;
use tauri::AppHandle;

use crate::commands::run_blocking;
use crate::plugins::registry::{
    install_plugin_from_dir, list_external_plugins as scan_external_plugins,
    set_plugin_enabled as update_plugin_enabled, uninstall_plugin, ExternalPluginMeta,
};
use crate::plugins::storage;
use crate::utils::opener::open_directory;
use crate::utils::paths::{AppPaths, AppPathsInfo};

/// Returns the resolved application directories (`plugins`, `config`, `data`, `logs`).
#[tauri::command]
#[specta::specta]
pub async fn get_app_paths(app: AppHandle) -> Result<AppPathsInfo, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    Ok(paths.to_info())
}

/// Opens the writable `plugins/` directory in the OS file manager.
#[tauri::command]
#[specta::specta]
pub async fn open_plugins_dir(app: AppHandle) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    open_directory(&app, &paths.plugins_dir, "plugins").map_err(Into::into)
}

/// Lists all discovered external plugins in `plugins/` (and optional bundled plugins dir).
#[tauri::command]
#[specta::specta]
pub async fn list_external_plugins(app: AppHandle) -> Result<Vec<ExternalPluginMeta>, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || Ok(scan_external_plugins(&paths))).await
}

/// Enables or disables an external plugin by ID.
#[tauri::command]
#[specta::specta]
pub async fn set_plugin_enabled(
    app: AppHandle,
    plugin_id: String,
    enabled: bool,
) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || update_plugin_enabled(&paths, &plugin_id, enabled)).await
}

/// Copies a local plugin folder into `<plugins_dir>/<plugin_id>` after manifest validation.
#[tauri::command]
#[specta::specta]
pub async fn install_external_plugin(
    app: AppHandle,
    source_dir: String,
) -> Result<ExternalPluginMeta, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || install_plugin_from_dir(&paths, &PathBuf::from(source_dir))).await
}

/// Removes an installed writable external plugin directory.
#[tauri::command]
#[specta::specta]
pub async fn uninstall_external_plugin(app: AppHandle, plugin_id: String) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || uninstall_plugin(&paths, &plugin_id)).await
}

/// Reads a JSON value from `<data_dir>/plugins/<plugin_id>.json`.
#[tauri::command]
#[specta::specta]
pub async fn plugin_storage_get(
    app: AppHandle,
    plugin_id: String,
    key: String,
) -> Result<Option<Value>, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || storage::get_value(&paths, &plugin_id, &key)).await
}

/// Writes a JSON value to `<data_dir>/plugins/<plugin_id>.json`.
#[tauri::command]
#[specta::specta]
pub async fn plugin_storage_set(
    app: AppHandle,
    plugin_id: String,
    key: String,
    value: Value,
) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || storage::set_value(&paths, &plugin_id, &key, value)).await
}

/// Removes a key from `<data_dir>/plugins/<plugin_id>.json`.
#[tauri::command]
#[specta::specta]
pub async fn plugin_storage_remove(
    app: AppHandle,
    plugin_id: String,
    key: String,
) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || storage::remove_value(&paths, &plugin_id, &key)).await
}
