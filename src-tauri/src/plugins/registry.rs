//! External plugin discovery, enable/disable persistence, and install/uninstall operations.

use serde::{Deserialize, Serialize};
use specta::Type;
use std::collections::HashSet;
use std::path::{Path, PathBuf};

use crate::error::{AppError, AppResult};
use crate::plugins::manifest::{
    load_manifest, validate_plugin_id, ExternalPluginManifest, PluginRuntime,
};
use crate::utils::fs::{copy_dir_bounded, read_json_optional, write_json_bounded};
use crate::utils::paths::AppPaths;

const MAX_INSTALL_BYTES: u64 = 50 * 1024 * 1024; // 50 MB

/// Persisted plugin toggle state in `<config_dir>/plugins.json`.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct PluginsStateConfig {
    #[serde(default)]
    pub disabled: Vec<String>,
}

/// Discovered external plugin descriptor sent to the frontend.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct ExternalPluginMeta {
    pub manifest: ExternalPluginManifest,
    pub enabled: bool,
    pub readonly: bool,
    pub entry: String,
    pub runtime: PluginRuntime,
    pub dir_path: String,
    pub load_error: Option<String>,
}

fn state_file_path(paths: &AppPaths) -> PathBuf {
    paths.config_dir.join("plugins.json")
}

/// Loads the disabled plugin ID set from `<config_dir>/plugins.json`.
pub fn load_plugins_state(paths: &AppPaths) -> PluginsStateConfig {
    let path = state_file_path(paths);
    match read_json_optional::<PluginsStateConfig>(&path, "plugins state") {
        Ok(Some(state)) => state,
        Ok(None) => PluginsStateConfig::default(),
        Err(err) => {
            log::warn!("Failed to load plugins state {}: {err}", path.display());
            PluginsStateConfig::default()
        }
    }
}

/// Saves plugin toggle state atomically to `<config_dir>/plugins.json`.
pub fn save_plugins_state(paths: &AppPaths, state: &PluginsStateConfig) -> AppResult<()> {
    write_json_bounded(&state_file_path(paths), state, None, "Plugins state")
}

/// Scans writable `plugins/` and optional read-only `bundled_plugins_dir`.
pub fn list_external_plugins(paths: &AppPaths) -> Vec<ExternalPluginMeta> {
    let state = load_plugins_state(paths);
    let disabled_set: HashSet<String> = state.disabled.into_iter().collect();

    let mut seen_ids = HashSet::new();
    let mut results = Vec::new();

    scan_plugins_dir(
        &paths.plugins_dir,
        false,
        &disabled_set,
        &mut seen_ids,
        &mut results,
    );

    if let Some(bundled_dir) = &paths.bundled_plugins_dir {
        scan_plugins_dir(
            bundled_dir,
            true,
            &disabled_set,
            &mut seen_ids,
            &mut results,
        );
    }

    results.sort_by(|a, b| a.manifest.name.cmp(&b.manifest.name));
    results
}

fn build_meta(
    manifest: ExternalPluginManifest,
    enabled: bool,
    readonly: bool,
    plugin_dir: &Path,
) -> ExternalPluginMeta {
    let entry = manifest.resolved_entry();
    let runtime = manifest.resolved_runtime();
    ExternalPluginMeta {
        manifest,
        enabled,
        readonly,
        entry,
        runtime,
        dir_path: plugin_dir.to_string_lossy().into_owned(),
        load_error: None,
    }
}

fn scan_plugins_dir(
    dir: &Path,
    readonly: bool,
    disabled_set: &HashSet<String>,
    seen_ids: &mut HashSet<String>,
    out: &mut Vec<ExternalPluginMeta>,
) {
    if !dir.is_dir() {
        return;
    }

    let entries = match std::fs::read_dir(dir) {
        Ok(e) => e,
        Err(err) => {
            log::warn!("Failed to read plugins dir {}: {err}", dir.display());
            return;
        }
    };

    for entry in entries.flatten() {
        let plugin_dir = entry.path();
        if !plugin_dir.is_dir() {
            continue;
        }

        let dir_name = entry.file_name().to_string_lossy().into_owned();
        if dir_name.starts_with('.') {
            continue;
        }

        match load_manifest(&plugin_dir) {
            Ok(manifest) => {
                if !seen_ids.insert(manifest.id.clone()) {
                    continue;
                }
                let enabled = !disabled_set.contains(&manifest.id);
                out.push(build_meta(manifest, enabled, readonly, &plugin_dir));
            }
            Err(err) => {
                // Surface malformed directories in UI when manifest.json exists
                if plugin_dir.join("manifest.json").exists() && seen_ids.insert(dir_name.clone()) {
                    out.push(ExternalPluginMeta {
                        manifest: ExternalPluginManifest {
                            id: dir_name.clone(),
                            name: dir_name,
                            version: "0.0.0".to_string(),
                            name_i18n: None,
                            entry: None,
                            slot: None,
                            description: None,
                            description_i18n: None,
                            author: None,
                            runtime: None,
                            permissions: None,
                            lazy: None,
                        },
                        enabled: false,
                        readonly,
                        entry: "index.js".to_string(),
                        runtime: PluginRuntime::Esm,
                        dir_path: plugin_dir.to_string_lossy().into_owned(),
                        load_error: Some(err.to_string()),
                    });
                }
            }
        }
    }
}

/// Resolves the directory path on disk for an enabled external plugin.
pub fn resolve_plugin_dir(paths: &AppPaths, plugin_id: &str) -> Option<(PathBuf, bool)> {
    if validate_plugin_id(plugin_id).is_err() {
        return None;
    }

    let state = load_plugins_state(paths);
    if state.disabled.iter().any(|id| id == plugin_id) {
        return None;
    }

    for (base_dir, readonly) in [
        (Some(&paths.plugins_dir), false),
        (paths.bundled_plugins_dir.as_ref(), true),
    ] {
        let Some(dir) = base_dir else { continue };
        if !dir.is_dir() {
            continue;
        }

        // Fast path: directory name matches plugin ID (standard layout)
        let direct = dir.join(plugin_id);
        if direct.is_dir() {
            if let Ok(manifest) = load_manifest(&direct) {
                if manifest.id == plugin_id {
                    return Some((direct, readonly));
                }
            }
        }

        // Fallback scan when folder name differs from manifest.id
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let candidate = entry.path();
                if candidate == direct || !candidate.is_dir() {
                    continue;
                }
                if let Ok(manifest) = load_manifest(&candidate) {
                    if manifest.id == plugin_id {
                        return Some((candidate, readonly));
                    }
                }
            }
        }
    }

    None
}

/// Updates the enabled/disabled flag for a plugin ID.
pub fn set_plugin_enabled(paths: &AppPaths, plugin_id: &str, enabled: bool) -> AppResult<()> {
    validate_plugin_id(plugin_id)?;
    let mut state = load_plugins_state(paths);
    state.disabled.retain(|id| id != plugin_id);
    if !enabled {
        state.disabled.push(plugin_id.to_string());
    }
    save_plugins_state(paths, &state)
}

/// Copies a local plugin folder into `<plugins_dir>/<plugin_id>` after validating its manifest.
pub fn install_plugin_from_dir(
    paths: &AppPaths,
    source_dir: &Path,
) -> AppResult<ExternalPluginMeta> {
    if !source_dir.is_dir() {
        return Err(AppError::Validation(format!(
            "Selected path is not a directory: {}",
            source_dir.display()
        )));
    }

    let manifest = load_manifest(source_dir)?;
    let target_dir = paths.plugins_dir.join(&manifest.id);

    if target_dir.exists() {
        std::fs::remove_dir_all(&target_dir).map_err(|e| {
            AppError::io_path("Failed to replace existing plugin dir", &target_dir, e)
        })?;
    }

    copy_dir_bounded(source_dir, &target_dir, MAX_INSTALL_BYTES)?;

    // Ensure newly installed plugin is enabled
    set_plugin_enabled(paths, &manifest.id, true)?;

    Ok(build_meta(manifest, true, false, &target_dir))
}

/// Removes an installed writable plugin directory and clears its disabled state.
pub fn uninstall_plugin(paths: &AppPaths, plugin_id: &str) -> AppResult<()> {
    validate_plugin_id(plugin_id)?;

    let mut removed = false;
    if paths.plugins_dir.is_dir() {
        let entries = std::fs::read_dir(&paths.plugins_dir)
            .map_err(|e| AppError::io_path("Failed to read plugins dir", &paths.plugins_dir, e))?;

        for entry in entries.flatten() {
            let candidate = entry.path();
            if !candidate.is_dir() {
                continue;
            }
            let matches_id = load_manifest(&candidate)
                .map(|m| m.id == plugin_id)
                .unwrap_or_else(|_| entry.file_name().to_string_lossy() == plugin_id);

            if matches_id {
                std::fs::remove_dir_all(&candidate)
                    .map_err(|e| AppError::io_path("Failed to delete plugin dir", &candidate, e))?;
                removed = true;
                break;
            }
        }
    }

    if !removed {
        return Err(AppError::NotFound(format!(
            "Writable plugin '{plugin_id}' not found"
        )));
    }

    let mut state = load_plugins_state(paths);
    state.disabled.retain(|id| id != plugin_id);
    save_plugins_state(paths, &state)
}
