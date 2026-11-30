//! Emergency data recovery commands.
//!
//! Provides a typed recovery persistence API for crash recovery or session snapshots.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use specta::Type;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::AppHandle;

use crate::commands::run_blocking_map;
use crate::error::AppError;
use crate::utils::fs::atomic_write_string;
use crate::utils::paths::AppPaths;
use crate::utils::validation::validate_filename;

/// Maximum size for recovery data files (10MB).
pub const MAX_RECOVERY_DATA_BYTES: u32 = 10_485_760;

const RECOVERY_RETENTION_SECS: u64 = 7 * 24 * 60 * 60;

/// Error types for recovery operations (typed for frontend matching).
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(tag = "type")]
pub enum RecoveryError {
    /// File does not exist (expected case, not a failure).
    FileNotFound,
    /// Filename validation failed.
    ValidationError { message: String },
    /// Data exceeds size limit.
    DataTooLarge { max_bytes: u32 },
    /// File system read/write error.
    IoError { message: String },
    /// JSON serialization/deserialization error.
    ParseError { message: String },
}

impl std::fmt::Display for RecoveryError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            RecoveryError::FileNotFound => write!(f, "File not found"),
            RecoveryError::ValidationError { message } => write!(f, "Validation error: {message}"),
            RecoveryError::DataTooLarge { max_bytes } => {
                write!(f, "Data too large (max {max_bytes} bytes)")
            }
            RecoveryError::IoError { message } => write!(f, "IO error: {message}"),
            RecoveryError::ParseError { message } => write!(f, "Parse error: {message}"),
        }
    }
}

impl From<AppError> for RecoveryError {
    fn from(err: AppError) -> Self {
        match err {
            AppError::Validation(message) | AppError::PathEscape(message) => {
                RecoveryError::ValidationError { message }
            }
            AppError::NotFound(_) => RecoveryError::FileNotFound,
            AppError::Json { .. } => RecoveryError::ParseError {
                message: err.to_string(),
            },
            AppError::QuotaExceeded { .. } => RecoveryError::DataTooLarge {
                max_bytes: MAX_RECOVERY_DATA_BYTES,
            },
            AppError::Io { .. } | AppError::LockPoisoned(_) | AppError::External(_) => {
                RecoveryError::IoError {
                    message: err.to_string(),
                }
            }
        }
    }
}

fn recovery_paths(app: &AppHandle) -> Result<AppPaths, RecoveryError> {
    AppPaths::get_or_resolve(app).map_err(RecoveryError::from)
}

/// Saves emergency data to a JSON file for later recovery.
/// Validates filename and enforces a 10MB size limit.
#[tauri::command]
#[specta::specta]
pub async fn save_emergency_data(
    app: AppHandle,
    filename: String,
    data: Value,
) -> Result<(), RecoveryError> {
    log::info!("Saving emergency data to file: {filename}");
    validate_filename(&filename)?;
    let paths = recovery_paths(&app)?;

    run_blocking_map(
        move || {
            let json_content = serde_json::to_string_pretty(&data).map_err(|e| {
                log::error!("Failed to serialize emergency data: {e}");
                RecoveryError::ParseError {
                    message: e.to_string(),
                }
            })?;

            if json_content.len() > MAX_RECOVERY_DATA_BYTES as usize {
                return Err(RecoveryError::DataTooLarge {
                    max_bytes: MAX_RECOVERY_DATA_BYTES,
                });
            }

            let file_path = paths.recovery_dir.join(format!("{filename}.json"));
            atomic_write_string(&file_path, &json_content)?;
            log::info!("Successfully saved emergency data to {file_path:?}");
            Ok(())
        },
        |e| RecoveryError::IoError {
            message: format!("Background task failed: {e}"),
        },
    )
    .await
}

/// Loads emergency data from a previously saved JSON file.
/// Returns `FileNotFound` if the file doesn't exist.
#[tauri::command]
#[specta::specta]
pub async fn load_emergency_data(app: AppHandle, filename: String) -> Result<Value, RecoveryError> {
    log::info!("Loading emergency data from file: {filename}");
    validate_filename(&filename)?;
    let paths = recovery_paths(&app)?;

    run_blocking_map(
        move || {
            let file_path = paths.recovery_dir.join(format!("{filename}.json"));
            if !file_path.exists() {
                log::info!("Recovery file not found: {file_path:?}");
                return Err(RecoveryError::FileNotFound);
            }

            let contents = std::fs::read_to_string(&file_path).map_err(|e| {
                log::error!("Failed to read recovery file: {e}");
                RecoveryError::IoError {
                    message: e.to_string(),
                }
            })?;

            let data: Value = serde_json::from_str(&contents).map_err(|e| {
                log::error!("Failed to parse recovery JSON: {e}");
                RecoveryError::ParseError {
                    message: e.to_string(),
                }
            })?;

            log::info!("Successfully loaded emergency data");
            Ok(data)
        },
        |e| RecoveryError::IoError {
            message: format!("Background task failed: {e}"),
        },
    )
    .await
}

/// Removes recovery files older than 7 days and returns the count of removed files.
#[tauri::command]
#[specta::specta]
pub async fn cleanup_old_recovery_files(app: AppHandle) -> Result<u32, RecoveryError> {
    log::info!("Cleaning up old recovery files");
    let paths = recovery_paths(&app)?;

    run_blocking_map(
        move || {
            let now = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_err(|e| RecoveryError::IoError {
                    message: e.to_string(),
                })?
                .as_secs();
            let cutoff = now.saturating_sub(RECOVERY_RETENTION_SECS);

            let entries = std::fs::read_dir(&paths.recovery_dir).map_err(|e| {
                log::error!("Failed to read recovery directory: {e}");
                RecoveryError::IoError {
                    message: e.to_string(),
                }
            })?;

            let mut removed_count = 0;
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().is_none_or(|ext| ext != "json") {
                    continue;
                }

                let Ok(metadata) = entry.metadata() else {
                    continue;
                };
                let Ok(modified) = metadata.modified() else {
                    continue;
                };
                let Ok(modified_secs) = modified.duration_since(UNIX_EPOCH).map(|d| d.as_secs())
                else {
                    continue;
                };

                if modified_secs < cutoff {
                    match std::fs::remove_file(&path) {
                        Ok(_) => {
                            log::info!("Removed old recovery file: {path:?}");
                            removed_count += 1;
                        }
                        Err(e) => {
                            log::warn!("Failed to remove old recovery file: {e}");
                        }
                    }
                }
            }

            log::info!("Cleanup complete. Removed {removed_count} old recovery files");
            Ok(removed_count)
        },
        |e| RecoveryError::IoError {
            message: format!("Background task failed: {e}"),
        },
    )
    .await
}
