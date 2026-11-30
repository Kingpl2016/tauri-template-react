//! Safe filesystem and JSON persistence helpers powered by `tempfile` and `walkdir`.

use serde::de::DeserializeOwned;
use serde::Serialize;
use std::io::Write;
use std::path::Path;
use tempfile::NamedTempFile;
use walkdir::WalkDir;

use crate::error::{AppError, AppResult};

/// Writes string content to `path` atomically using a temporary file and rename.
pub fn atomic_write_string(path: &Path, content: &str) -> AppResult<()> {
    let parent = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));

    std::fs::create_dir_all(parent)
        .map_err(|e| AppError::io_path("Failed to create parent directory", parent, e))?;

    let mut tmp = NamedTempFile::new_in(parent)
        .map_err(|e| AppError::io_path("Failed to create temp file in", parent, e))?;

    tmp.write_all(content.as_bytes())
        .map_err(|e| AppError::io_path("Failed to write temp file for", path, e))?;

    tmp.persist(path)
        .map_err(|e| AppError::io_path("Failed to finalize file", path, e.error))?;

    Ok(())
}

/// Reads and deserializes a JSON file if it exists and is non-empty.
pub fn read_json_optional<T: DeserializeOwned>(path: &Path, label: &str) -> AppResult<Option<T>> {
    if !path.is_file() {
        return Ok(None);
    }

    let raw = std::fs::read_to_string(path)
        .map_err(|e| AppError::io_path(&format!("Failed to read {label}"), path, e))?;
    if raw.trim().is_empty() {
        return Ok(None);
    }

    let parsed = serde_json::from_str(&raw)
        .map_err(|e| AppError::json_path(&format!("Corrupted {label} JSON in"), path, e))?;
    Ok(Some(parsed))
}

/// Serializes `value` as pretty JSON, enforces an optional size limit, and writes atomically.
pub fn write_json_bounded<T: Serialize>(
    path: &Path,
    value: &T,
    max_bytes: Option<usize>,
    resource: &'static str,
) -> AppResult<()> {
    let content = serde_json::to_string_pretty(value)
        .map_err(|e| AppError::json(format!("Failed to serialize {resource}"), e))?;

    if let Some(limit) = max_bytes {
        if content.len() > limit {
            return Err(AppError::QuotaExceeded {
                resource,
                max_bytes: limit as u64,
            });
        }
    }

    atomic_write_string(path, &content)
}

/// Copies a plugin directory recursively while skipping VCS/dependency bloat and enforcing a size cap.
pub fn copy_dir_bounded(src: &Path, dst: &Path, max_bytes: u64) -> AppResult<()> {
    std::fs::create_dir_all(dst)
        .map_err(|e| AppError::io_path("Failed to create directory", dst, e))?;

    let mut total_bytes: u64 = 0;

    let walker = WalkDir::new(src)
        .follow_links(false)
        .into_iter()
        .filter_entry(|entry| {
            let name = entry.file_name().to_string_lossy();
            !matches!(name.as_ref(), "node_modules" | ".git" | ".DS_Store")
        });

    for entry in walker {
        let entry = entry
            .map_err(|e| AppError::External(format!("Failed to walk {}: {e}", src.display())))?;
        let rel = entry
            .path()
            .strip_prefix(src)
            .map_err(|e| AppError::External(format!("Failed to strip prefix: {e}")))?;

        if rel.as_os_str().is_empty() {
            continue;
        }

        let target = dst.join(rel);
        if entry.file_type().is_dir() {
            std::fs::create_dir_all(&target)
                .map_err(|e| AppError::io_path("Failed to create directory", &target, e))?;
        } else if entry.file_type().is_file() {
            let len = entry
                .metadata()
                .map_err(|e| {
                    AppError::External(format!("Failed to inspect {}: {e}", entry.path().display()))
                })?
                .len();
            total_bytes = total_bytes.saturating_add(len);
            if total_bytes > max_bytes {
                return Err(AppError::QuotaExceeded {
                    resource: "Plugin package",
                    max_bytes,
                });
            }
            std::fs::copy(entry.path(), &target).map_err(|e| {
                AppError::io(
                    format!(
                        "Failed to copy {} to {}",
                        entry.path().display(),
                        target.display()
                    ),
                    e,
                )
            })?;
        }
    }

    Ok(())
}
