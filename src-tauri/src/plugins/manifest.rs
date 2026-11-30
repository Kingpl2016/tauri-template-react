//! External plugin manifest parsing and path safety validation.

use regex::Regex;
use serde::{Deserialize, Serialize};
use specta::Type;
use std::collections::HashMap;
use std::path::{Component, Path, PathBuf};
use std::sync::LazyLock;

static PLUGIN_ID_PATTERN: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-z0-9][a-z0-9_-]{0,63}$").expect("Failed to compile plugin id regex")
});

/// Lazy activation hints declared in `manifest.json` (optional).
#[derive(Debug, Clone, Default, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct PluginLazyConfig {
    #[serde(default)]
    pub on_command: Vec<String>,
    #[serde(default)]
    pub on_slot: Vec<String>,
}

/// Declarative plugin manifest stored at `<plugin-dir>/manifest.json`.
/// Only `id`, `name`, and `version` are strictly required; `entry` defaults to `index.js`.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct ExternalPluginManifest {
    pub id: String,
    pub name: String,
    pub version: String,
    #[serde(default)]
    pub name_i18n: Option<HashMap<String, String>>,
    #[serde(default)]
    pub entry: Option<String>,
    #[serde(default)]
    pub slot: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub description_i18n: Option<HashMap<String, String>>,
    #[serde(default)]
    pub author: Option<String>,
    #[serde(default)]
    pub runtime: Option<String>,
    #[serde(default)]
    pub permissions: Option<Vec<String>>,
    #[serde(default)]
    pub lazy: Option<PluginLazyConfig>,
}

impl ExternalPluginManifest {
    /// Returns the normalized relative entry file path (defaults to `index.js`).
    pub fn resolved_entry(&self) -> String {
        self.entry
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("index.js")
            .trim_start_matches("./")
            .replace('\\', "/")
    }

    /// Infers the effective runtime (`iframe`, `worker`, or `esm`) if `runtime` is omitted.
    pub fn resolved_runtime(&self) -> String {
        if let Some(rt) = self
            .runtime
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            return rt.to_string();
        }
        let entry = self.resolved_entry().to_ascii_lowercase();
        if entry.ends_with(".html") || entry.ends_with(".htm") {
            "iframe".to_string()
        } else if entry.ends_with(".worker.js") || entry.ends_with(".worker.mjs") {
            "worker".to_string()
        } else {
            "esm".to_string()
        }
    }
}

/// Validates a plugin identifier against strict alphanumeric/dash/underscore rules.
pub fn validate_plugin_id(id: &str) -> Result<(), String> {
    if !PLUGIN_ID_PATTERN.is_match(id) {
        return Err(format!(
            "Invalid plugin id '{id}': must match ^[a-z0-9][a-z0-9_-]{{0,63}}$"
        ));
    }
    Ok(())
}

/// Reads and validates `<plugin_dir>/manifest.json`.
pub fn load_manifest(plugin_dir: &Path) -> Result<ExternalPluginManifest, String> {
    let manifest_path = plugin_dir.join("manifest.json");
    if !manifest_path.is_file() {
        return Err(format!("Missing manifest.json in {}", plugin_dir.display()));
    }

    let raw = std::fs::read_to_string(&manifest_path)
        .map_err(|e| format!("Failed to read {}: {e}", manifest_path.display()))?;

    let manifest: ExternalPluginManifest = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid JSON in {}: {e}", manifest_path.display()))?;

    validate_plugin_id(&manifest.id)?;
    if manifest.name.trim().is_empty() {
        return Err("Plugin manifest 'name' cannot be empty".to_string());
    }
    if manifest.version.trim().is_empty() {
        return Err("Plugin manifest 'version' cannot be empty".to_string());
    }

    // Ensure entry path stays strictly inside the plugin directory
    let entry = manifest.resolved_entry();
    let _ = resolve_safe_plugin_file(plugin_dir, &entry)?;

    Ok(manifest)
}

/// Resolves a relative asset path inside `plugin_dir`, blocking traversal and symlink escapes.
pub fn resolve_safe_plugin_file(plugin_dir: &Path, rel_path: &str) -> Result<PathBuf, String> {
    let normalized = rel_path.replace('\\', "/");
    let candidate_rel = Path::new(&normalized);

    if candidate_rel.is_absolute() {
        return Err(format!("Absolute paths are not allowed: {rel_path}"));
    }

    for component in candidate_rel.components() {
        match component {
            Component::Normal(_) | Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!("Path traversal is not allowed: {rel_path}"));
            }
        }
    }

    let canon_root = std::fs::canonicalize(plugin_dir)
        .map_err(|e| format!("Failed to canonicalize plugin dir: {e}"))?;
    let joined = canon_root.join(candidate_rel);
    let canon_target = std::fs::canonicalize(&joined)
        .map_err(|e| format!("Plugin file not found ({rel_path}): {e}"))?;

    if !canon_target.starts_with(&canon_root) {
        return Err(format!(
            "Resolved path escapes plugin directory: {rel_path}"
        ));
    }

    if !canon_target.is_file() {
        return Err(format!("Plugin asset is not a file: {rel_path}"));
    }

    Ok(canon_target)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_plugin(name: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("time")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("tauri-manifest-test-{name}-{nanos}"));
        std::fs::create_dir_all(&dir).expect("mkdir");
        dir
    }

    #[test]
    fn validates_plugin_id_and_blocks_traversal() {
        assert!(validate_plugin_id("hello-world_1").is_ok());
        assert!(validate_plugin_id("../evil").is_err());
        assert!(validate_plugin_id("BadUpper").is_err());
        assert!(validate_plugin_id("").is_err());
    }

    #[test]
    fn infers_runtime_from_entry_extension() {
        let base = ExternalPluginManifest {
            id: "demo".to_string(),
            name: "Demo".to_string(),
            version: "1.0.0".to_string(),
            name_i18n: None,
            entry: Some("ui/index.html".to_string()),
            slot: None,
            description: None,
            description_i18n: None,
            author: None,
            runtime: None,
            permissions: None,
            lazy: None,
        };
        assert_eq!(base.resolved_runtime(), "iframe");

        let worker = ExternalPluginManifest {
            entry: Some("bg.worker.js".to_string()),
            ..base.clone()
        };
        assert_eq!(worker.resolved_runtime(), "worker");

        let esm = ExternalPluginManifest {
            entry: None,
            ..base
        };
        assert_eq!(esm.resolved_entry(), "index.js");
        assert_eq!(esm.resolved_runtime(), "esm");
    }

    #[test]
    fn blocks_parent_dir_escape_in_entry() {
        let dir = make_temp_plugin("escape");
        std::fs::write(
            dir.join("manifest.json"),
            r#"{"id":"escape","name":"Escape","version":"1.0.0","entry":"../secret.js"}"#,
        )
        .expect("write manifest");

        let err = load_manifest(&dir).expect_err("should reject traversal");
        assert!(err.contains("traversal"));

        let _ = std::fs::remove_dir_all(&dir);
    }
}
