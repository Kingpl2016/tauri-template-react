//! Helpers for opening workspace directories in the OS file manager.

use std::path::Path;
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

use crate::error::{AppError, AppResult};

/// Opens `dir` in the system file manager.
pub fn open_directory(app: &AppHandle, dir: &Path, label: &str) -> AppResult<()> {
    let path_str = dir.to_string_lossy().into_owned();
    app.opener()
        .open_path(path_str, None::<&str>)
        .map_err(|e| AppError::External(format!("Failed to open {label} directory: {e}")))
}
