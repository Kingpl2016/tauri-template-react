//! Unified application directory resolution.
//!
//! Prefers portable directories next to the executable (`plugins/`, `config/`, `data/`, `logs/`)
//! when writable. In debug builds, uses `<repo>/.app-local/` to keep `target/debug/` clean.
//! When the executable directory is read-only (e.g. Program Files, macOS App Translocation),
//! falls back to the OS app data directory while still keeping `<exe_dir>/plugins/` readable.

use crate::error::{AppError, AppResult};
use serde::{Deserialize, Serialize};
use specta::Type;
use std::fs::OpenOptions;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// Resolved directory paths exposed to the frontend.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AppPathsInfo {
    pub root_dir: String,
    pub plugins_dir: String,
    pub bundled_plugins_dir: Option<String>,
    pub skills_dir: String,
    pub config_dir: String,
    pub data_dir: String,
    pub plugin_data_dir: String,
    pub logs_dir: String,
    pub is_portable: bool,
}

/// Internal resolved path container.
#[derive(Debug, Clone)]
pub struct AppPaths {
    pub root_dir: PathBuf,
    pub plugins_dir: PathBuf,
    pub bundled_plugins_dir: Option<PathBuf>,
    pub skills_dir: PathBuf,
    pub config_dir: PathBuf,
    pub data_dir: PathBuf,
    pub plugin_data_dir: PathBuf,
    pub recovery_dir: PathBuf,
    pub logs_dir: PathBuf,
    pub is_portable: bool,
}

impl AppPaths {
    /// Returns cached `AppPaths` from Tauri managed state when available,
    /// falling back to resolving and creating directories on demand.
    pub fn get_or_resolve(app: &AppHandle) -> AppResult<Self> {
        if let Some(cached) = app.try_state::<Self>() {
            return Ok((*cached).clone());
        }
        Self::resolve(app)
    }

    /// Resolves application paths for the running Tauri app and ensures directories exist.
    pub fn resolve(app: &AppHandle) -> AppResult<Self> {
        let fallback_dir = app.path().app_data_dir().map_err(|e| {
            AppError::External(format!("Failed to resolve fallback app data dir: {e}"))
        })?;

        let exe_dir = resolve_exe_parent_dir();
        let paths = if cfg!(debug_assertions) {
            let dev_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .parent()
                .map(|p| p.join(".app-local"))
                .unwrap_or(fallback_dir);
            Self::from_root(dev_root, None, true)
        } else {
            Self::resolve_release(exe_dir.as_deref(), &fallback_dir)
        };

        paths.ensure_dirs()?;
        Ok(paths)
    }

    /// Resolves paths in release mode using portable-first strategy with read-only fallback.
    pub fn resolve_release(exe_dir: Option<&Path>, fallback_dir: &Path) -> Self {
        if let Some(dir) = exe_dir {
            if is_dir_writable(dir) {
                return Self::from_root(dir.to_path_buf(), None, true);
            }
            let bundled = dir.join("plugins");
            let bundled_opt = if bundled.is_dir() {
                Some(bundled)
            } else {
                None
            };
            return Self::from_root(fallback_dir.to_path_buf(), bundled_opt, false);
        }

        Self::from_root(fallback_dir.to_path_buf(), None, false)
    }

    /// Constructs all standard subdirectories under a chosen root.
    pub fn from_root(
        root_dir: PathBuf,
        bundled_plugins_dir: Option<PathBuf>,
        is_portable: bool,
    ) -> Self {
        let plugins_dir = root_dir.join("plugins");
        let skills_dir = root_dir.join("skills");
        let config_dir = root_dir.join("config");
        let data_dir = root_dir.join("data");
        let plugin_data_dir = data_dir.join("plugins");
        let recovery_dir = data_dir.join("recovery");
        let logs_dir = root_dir.join("logs");

        Self {
            root_dir,
            plugins_dir,
            bundled_plugins_dir,
            skills_dir,
            config_dir,
            data_dir,
            plugin_data_dir,
            recovery_dir,
            logs_dir,
            is_portable,
        }
    }

    /// Ensures all writable subdirectories exist on disk.
    pub fn ensure_dirs(&self) -> AppResult<()> {
        for dir in [
            &self.plugins_dir,
            &self.skills_dir,
            &self.config_dir,
            &self.data_dir,
            &self.plugin_data_dir,
            &self.recovery_dir,
            &self.logs_dir,
        ] {
            std::fs::create_dir_all(dir)
                .map_err(|e| AppError::io_path("Failed to create directory", dir, e))?;
        }
        Ok(())
    }

    /// Converts to serializable DTO for frontend consumption.
    pub fn to_info(&self) -> AppPathsInfo {
        AppPathsInfo {
            root_dir: self.root_dir.to_string_lossy().into_owned(),
            plugins_dir: self.plugins_dir.to_string_lossy().into_owned(),
            bundled_plugins_dir: self
                .bundled_plugins_dir
                .as_ref()
                .map(|p| p.to_string_lossy().into_owned()),
            skills_dir: self.skills_dir.to_string_lossy().into_owned(),
            config_dir: self.config_dir.to_string_lossy().into_owned(),
            data_dir: self.data_dir.to_string_lossy().into_owned(),
            plugin_data_dir: self.plugin_data_dir.to_string_lossy().into_owned(),
            logs_dir: self.logs_dir.to_string_lossy().into_owned(),
            is_portable: self.is_portable,
        }
    }
}

/// Resolves the logical software root directory from `current_exe()`.
/// On macOS `.app` bundles (`Foo.app/Contents/MacOS/foo`), returns the parent of `Foo.app`.
fn resolve_exe_parent_dir() -> Option<PathBuf> {
    let exe_path = std::env::current_exe().ok()?;
    let exe_dir = exe_path.parent()?;

    #[cfg(target_os = "macos")]
    {
        if exe_dir.ends_with("Contents/MacOS") {
            if let Some(bundle_parent) = exe_dir
                .parent()
                .and_then(|p| p.parent())
                .and_then(|p| p.parent())
            {
                return Some(bundle_parent.to_path_buf());
            }
        }
    }

    Some(exe_dir.to_path_buf())
}

/// Probes whether `dir` supports creating and deleting files.
fn is_dir_writable(dir: &Path) -> bool {
    if !dir.is_dir() {
        return false;
    }

    let probe_path = dir.join(format!(".write-probe-{}", std::process::id()));
    let created = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&probe_path);

    match created {
        Ok(file) => {
            drop(file);
            let _ = std::fs::remove_file(&probe_path);
            true
        }
        Err(_) => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn resolves_portable_layout_when_exe_dir_is_writable() {
        let exe_dir = tempdir().expect("create temp exe dir");
        let fallback_dir = tempdir().expect("create temp fallback dir");

        let paths = AppPaths::resolve_release(Some(exe_dir.path()), fallback_dir.path());
        assert!(paths.is_portable);
        assert_eq!(paths.root_dir, exe_dir.path());
        assert_eq!(paths.plugins_dir, exe_dir.path().join("plugins"));
        assert_eq!(paths.skills_dir, exe_dir.path().join("skills"));
        assert_eq!(paths.config_dir, exe_dir.path().join("config"));
        assert_eq!(paths.data_dir, exe_dir.path().join("data"));
        assert_eq!(
            paths.plugin_data_dir,
            exe_dir.path().join("data").join("plugins")
        );
        assert_eq!(
            paths.recovery_dir,
            exe_dir.path().join("data").join("recovery")
        );
        assert_eq!(paths.logs_dir, exe_dir.path().join("logs"));

        paths.ensure_dirs().expect("ensure dirs");
        assert!(paths.plugins_dir.is_dir());
        assert!(paths.skills_dir.is_dir());
        assert!(paths.config_dir.is_dir());
        assert!(paths.plugin_data_dir.is_dir());
    }

    #[test]
    fn falls_back_to_app_data_dir_when_exe_dir_missing() {
        let missing_dir = PathBuf::from("/nonexistent/readonly/dir");
        let fallback_dir = tempdir().expect("create temp fallback dir");

        let paths = AppPaths::resolve_release(Some(&missing_dir), fallback_dir.path());
        assert!(!paths.is_portable);
        assert_eq!(paths.root_dir, fallback_dir.path());
        assert_eq!(paths.plugins_dir, fallback_dir.path().join("plugins"));
    }
}
