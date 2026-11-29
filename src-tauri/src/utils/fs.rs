//! Safe filesystem helpers powered by `tempfile` and `walkdir`.

use std::io::Write;
use std::path::Path;
use tempfile::NamedTempFile;
use walkdir::WalkDir;

/// Writes string content to `path` atomically using a temporary file and rename.
pub fn atomic_write_string(path: &Path, content: &str) -> Result<(), String> {
    let parent = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));

    std::fs::create_dir_all(parent).map_err(|e| {
        format!(
            "Failed to create parent directory {}: {e}",
            parent.display()
        )
    })?;

    let mut tmp = NamedTempFile::new_in(parent)
        .map_err(|e| format!("Failed to create temp file in {}: {e}", parent.display()))?;

    tmp.write_all(content.as_bytes())
        .map_err(|e| format!("Failed to write temp file {}: {e}", path.display()))?;

    tmp.persist(path)
        .map_err(|e| format!("Failed to finalize file {}: {}", path.display(), e.error))?;

    Ok(())
}

/// Copies a plugin directory recursively while skipping VCS/dependency bloat and enforcing a size cap.
pub fn copy_dir_bounded(src: &Path, dst: &Path, max_bytes: u64) -> Result<(), String> {
    std::fs::create_dir_all(dst)
        .map_err(|e| format!("Failed to create directory {}: {e}", dst.display()))?;

    let mut total_bytes: u64 = 0;

    let walker = WalkDir::new(src)
        .follow_links(false)
        .into_iter()
        .filter_entry(|entry| {
            let name = entry.file_name().to_string_lossy();
            !matches!(name.as_ref(), "node_modules" | ".git" | ".DS_Store")
        });

    for entry in walker {
        let entry = entry.map_err(|e| format!("Failed to walk {}: {e}", src.display()))?;
        let rel = entry
            .path()
            .strip_prefix(src)
            .map_err(|e| format!("Failed to strip prefix: {e}"))?;

        if rel.as_os_str().is_empty() {
            continue;
        }

        let target = dst.join(rel);
        if entry.file_type().is_dir() {
            std::fs::create_dir_all(&target)
                .map_err(|e| format!("Failed to create directory {}: {e}", target.display()))?;
        } else if entry.file_type().is_file() {
            let len = entry
                .metadata()
                .map_err(|e| format!("Failed to inspect {}: {e}", entry.path().display()))?
                .len();
            total_bytes = total_bytes.saturating_add(len);
            if total_bytes > max_bytes {
                return Err(format!(
                    "Plugin package exceeds maximum allowed size ({max_bytes} bytes)"
                ));
            }
            std::fs::copy(entry.path(), &target).map_err(|e| {
                format!(
                    "Failed to copy {} to {}: {e}",
                    entry.path().display(),
                    target.display()
                )
            })?;
        }
    }

    Ok(())
}
