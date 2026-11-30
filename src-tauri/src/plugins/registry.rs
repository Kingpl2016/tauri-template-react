//! External plugin discovery, enable/disable persistence, and install/uninstall operations.

use serde::{Deserialize, Serialize};
use specta::Type;
use std::collections::HashSet;
use std::path::{Path, PathBuf};

use crate::plugins::manifest::{load_manifest, validate_plugin_id, ExternalPluginManifest};
use crate::utils::fs::{atomic_write_string, copy_dir_bounded};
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
    pub runtime: String,
    pub dir_path: String,
    pub load_error: Option<String>,
}

fn state_file_path(paths: &AppPaths) -> PathBuf {
    paths.config_dir.join("plugins.json")
}

/// Loads the disabled plugin ID set from `<config_dir>/plugins.json`.
pub fn load_plugins_state(paths: &AppPaths) -> PluginsStateConfig {
    let path = state_file_path(paths);
    if !path.is_file() {
        return PluginsStateConfig::default();
    }

    match std::fs::read_to_string(&path) {
        Ok(raw) => serde_json::from_str::<PluginsStateConfig>(&raw).unwrap_or_default(),
        Err(err) => {
            log::warn!("Failed to read plugins state {}: {err}", path.display());
            PluginsStateConfig::default()
        }
    }
}

/// Saves plugin toggle state atomically to `<config_dir>/plugins.json`.
pub fn save_plugins_state(paths: &AppPaths, state: &PluginsStateConfig) -> Result<(), String> {
    let content = serde_json::to_string_pretty(state)
        .map_err(|e| format!("Failed to serialize plugins state: {e}"))?;
    atomic_write_string(&state_file_path(paths), &content)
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
                let entry_rel = manifest.resolved_entry();
                let runtime = manifest.resolved_runtime();
                out.push(ExternalPluginMeta {
                    manifest,
                    enabled,
                    readonly,
                    entry: entry_rel,
                    runtime,
                    dir_path: plugin_dir.to_string_lossy().into_owned(),
                    load_error: None,
                });
            }
            Err(err) => {
                // Surface malformed directories in UI when manifest.json exists or folder looks like a plugin
                if plugin_dir.join("manifest.json").exists() {
                    let fallback_id = dir_name.clone();
                    if seen_ids.insert(fallback_id.clone()) {
                        out.push(ExternalPluginMeta {
                            manifest: ExternalPluginManifest {
                                id: fallback_id,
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
                            runtime: "esm".to_string(),
                            dir_path: plugin_dir.to_string_lossy().into_owned(),
                            load_error: Some(err),
                        });
                    }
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
    let is_disabled = state.disabled.iter().any(|id| id == plugin_id);
    if is_disabled {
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
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let candidate = entry.path();
                if !candidate.is_dir() {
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
pub fn set_plugin_enabled(paths: &AppPaths, plugin_id: &str, enabled: bool) -> Result<(), String> {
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
) -> Result<ExternalPluginMeta, String> {
    if !source_dir.is_dir() {
        return Err(format!(
            "Selected path is not a directory: {}",
            source_dir.display()
        ));
    }

    let manifest = load_manifest(source_dir)?;
    let target_dir = paths.plugins_dir.join(&manifest.id);

    if target_dir.exists() {
        std::fs::remove_dir_all(&target_dir)
            .map_err(|e| format!("Failed to replace existing plugin directory: {e}"))?;
    }

    copy_dir_bounded(source_dir, &target_dir, MAX_INSTALL_BYTES)?;

    // Ensure newly installed plugin is enabled
    set_plugin_enabled(paths, &manifest.id, true)?;

    let entry = manifest.resolved_entry();
    let runtime = manifest.resolved_runtime();

    Ok(ExternalPluginMeta {
        manifest,
        enabled: true,
        readonly: false,
        entry,
        runtime,
        dir_path: target_dir.to_string_lossy().into_owned(),
        load_error: None,
    })
}

/// Removes an installed writable plugin directory and clears its disabled state.
pub fn uninstall_plugin(paths: &AppPaths, plugin_id: &str) -> Result<(), String> {
    validate_plugin_id(plugin_id)?;

    let mut removed = false;
    if paths.plugins_dir.is_dir() {
        let entries = std::fs::read_dir(&paths.plugins_dir)
            .map_err(|e| format!("Failed to read plugins dir: {e}"))?;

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
                    .map_err(|e| format!("Failed to delete plugin directory: {e}"))?;
                removed = true;
                break;
            }
        }
    }

    if !removed {
        return Err(format!("Writable plugin '{plugin_id}' not found"));
    }

    let mut state = load_plugins_state(paths);
    state.disabled.retain(|id| id != plugin_id);
    save_plugins_state(paths, &state)
}
