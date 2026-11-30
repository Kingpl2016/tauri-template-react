//! Tauri commands for portable `config/` JSON files and `skills/` (`SKILL.md`) management.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use specta::Type;
use std::path::{Path, PathBuf};
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

use crate::plugins::manifest::validate_plugin_id;
use crate::plugins::registry::list_external_plugins;
use crate::utils::fs::atomic_write_string;
use crate::utils::paths::AppPaths;

const MAX_CONFIG_BYTES: usize = 5 * 1024 * 1024;
const MAX_SKILL_BYTES: usize = 512 * 1024;

/// Discovered `SKILL.md` entry in `<skills_dir>` or an enabled plugin's `skills/` directory.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct SkillFileEntry {
    pub dir_name: String,
    pub raw_content: String,
    pub source: String,
    pub dir_path: String,
    pub plugin_id: Option<String>,
}

fn config_file_path(paths: &AppPaths, name: &str) -> Result<PathBuf, String> {
    validate_plugin_id(name)?;
    Ok(paths.config_dir.join(format!("{name}.json")))
}

pub fn read_config_in_paths(paths: &AppPaths, name: &str) -> Result<Option<Value>, String> {
    let path = config_file_path(paths, name)?;
    if !path.is_file() {
        return Ok(None);
    }
    let raw =
        std::fs::read_to_string(&path).map_err(|e| format!("Failed to read config {name}: {e}"))?;
    if raw.trim().is_empty() {
        return Ok(None);
    }
    let parsed: Value =
        serde_json::from_str(&raw).map_err(|e| format!("Corrupted config JSON ({name}): {e}"))?;
    Ok(Some(parsed))
}

pub fn write_config_in_paths(paths: &AppPaths, name: &str, value: &Value) -> Result<(), String> {
    let path = config_file_path(paths, name)?;
    let content = serde_json::to_string_pretty(value)
        .map_err(|e| format!("Failed to serialize config {name}: {e}"))?;
    if content.len() > MAX_CONFIG_BYTES {
        return Err(format!(
            "Config file '{name}' exceeds limit ({MAX_CONFIG_BYTES} bytes)"
        ));
    }
    atomic_write_string(&path, &content)
}

fn scan_skills_root(
    skills_root: &Path,
    source: &str,
    plugin_id: Option<&str>,
    out: &mut Vec<SkillFileEntry>,
) {
    if !skills_root.is_dir() {
        return;
    }
    let Ok(entries) = std::fs::read_dir(skills_root) else {
        return;
    };

    for entry in entries.flatten() {
        let dir_path = entry.path();
        if !dir_path.is_dir() {
            continue;
        }
        let Some(dir_name) = dir_path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if validate_plugin_id(dir_name).is_err() {
            continue;
        }
        let skill_md = dir_path.join("SKILL.md");
        if !skill_md.is_file() {
            continue;
        }
        let Ok(meta) = std::fs::metadata(&skill_md) else {
            continue;
        };
        if meta.len() > MAX_SKILL_BYTES as u64 {
            log::warn!(
                "Skipping oversized SKILL.md ({} bytes): {}",
                meta.len(),
                skill_md.display()
            );
            continue;
        }
        if let Ok(raw_content) = std::fs::read_to_string(&skill_md) {
            out.push(SkillFileEntry {
                dir_name: dir_name.to_string(),
                raw_content,
                source: source.to_string(),
                dir_path: dir_path.to_string_lossy().into_owned(),
                plugin_id: plugin_id.map(str::to_string),
            });
        }
    }
}

pub fn list_skills_in_paths(paths: &AppPaths) -> Vec<SkillFileEntry> {
    let mut results = Vec::new();
    scan_skills_root(&paths.skills_dir, "user", None, &mut results);

    for plugin in list_external_plugins(paths) {
        if !plugin.enabled {
            continue;
        }
        let plugin_skills_dir = PathBuf::from(&plugin.dir_path).join("skills");
        scan_skills_root(
            &plugin_skills_dir,
            "plugin",
            Some(&plugin.manifest.id),
            &mut results,
        );
    }

    results.sort_by(|a, b| a.dir_name.cmp(&b.dir_name));
    results
}

pub fn save_skill_in_paths(
    paths: &AppPaths,
    dir_name: &str,
    content: &str,
) -> Result<SkillFileEntry, String> {
    validate_plugin_id(dir_name)?;
    if content.len() > MAX_SKILL_BYTES {
        return Err(format!(
            "Skill '{dir_name}' exceeds max size ({MAX_SKILL_BYTES} bytes)"
        ));
    }
    let skill_dir = paths.skills_dir.join(dir_name);
    std::fs::create_dir_all(&skill_dir)
        .map_err(|e| format!("Failed to create skill directory {dir_name}: {e}"))?;
    let skill_file = skill_dir.join("SKILL.md");
    atomic_write_string(&skill_file, content)?;

    Ok(SkillFileEntry {
        dir_name: dir_name.to_string(),
        raw_content: content.to_string(),
        source: "user".to_string(),
        dir_path: skill_dir.to_string_lossy().into_owned(),
        plugin_id: None,
    })
}

pub fn delete_skill_in_paths(paths: &AppPaths, dir_name: &str) -> Result<(), String> {
    validate_plugin_id(dir_name)?;
    let skill_dir = paths.skills_dir.join(dir_name);
    if skill_dir.is_dir() {
        std::fs::remove_dir_all(&skill_dir)
            .map_err(|e| format!("Failed to delete skill '{dir_name}': {e}"))?;
    }
    Ok(())
}

/// Reads `<config_dir>/<name>.json`.
#[tauri::command]
#[specta::specta]
pub async fn read_config_file(app: AppHandle, name: String) -> Result<Option<Value>, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    read_config_in_paths(&paths, &name)
}

/// Atomically writes `<config_dir>/<name>.json`.
#[tauri::command]
#[specta::specta]
pub async fn write_config_file(app: AppHandle, name: String, value: Value) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    write_config_in_paths(&paths, &name, &value)
}

/// Opens the `<config_dir>` folder in the OS file manager.
#[tauri::command]
#[specta::specta]
pub async fn open_config_dir(app: AppHandle) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    let path_str = paths.config_dir.to_string_lossy().into_owned();
    app.opener()
        .open_path(path_str, None::<&str>)
        .map_err(|e| format!("Failed to open config directory: {e}"))
}

/// Lists all `SKILL.md` files in `<skills_dir>` and enabled external plugins' `skills/` folders.
#[tauri::command]
#[specta::specta]
pub async fn list_skills(app: AppHandle) -> Result<Vec<SkillFileEntry>, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    Ok(list_skills_in_paths(&paths))
}

/// Creates or updates `<skills_dir>/<dir_name>/SKILL.md`.
#[tauri::command]
#[specta::specta]
pub async fn save_skill(
    app: AppHandle,
    dir_name: String,
    content: String,
) -> Result<SkillFileEntry, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    save_skill_in_paths(&paths, &dir_name, &content)
}

/// Deletes `<skills_dir>/<dir_name>`.
#[tauri::command]
#[specta::specta]
pub async fn delete_skill(app: AppHandle, dir_name: String) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    delete_skill_in_paths(&paths, &dir_name)
}

/// Opens `<skills_dir>` in the OS file manager.
#[tauri::command]
#[specta::specta]
pub async fn open_skills_dir(app: AppHandle) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    let path_str = paths.skills_dir.to_string_lossy().into_owned();
    app.opener()
        .open_path(path_str, None::<&str>)
        .map_err(|e| format!("Failed to open skills directory: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_root(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("time")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("tauri-workspace-test-{label}-{nanos}"));
        std::fs::create_dir_all(&dir).expect("mkdir");
        dir
    }

    #[test]
    fn reads_and_writes_portable_config_file() {
        let root = temp_root("config");
        let paths = AppPaths::from_root(root.clone(), None, true);
        paths.ensure_dirs().expect("ensure dirs");

        assert_eq!(
            read_config_in_paths(&paths, "ai").expect("read empty"),
            None
        );

        write_config_in_paths(&paths, "ai", &json!({ "activeProviderId": "mock" }))
            .expect("write config");
        let loaded = read_config_in_paths(&paths, "ai").expect("read saved");
        assert_eq!(loaded, Some(json!({ "activeProviderId": "mock" })));
        assert!(paths.config_dir.join("ai.json").is_file());

        assert!(write_config_in_paths(&paths, "../evil", &json!({})).is_err());
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn saves_lists_and_deletes_skills_in_user_and_plugin_dirs() {
        let root = temp_root("skills");
        let paths = AppPaths::from_root(root.clone(), None, true);
        paths.ensure_dirs().expect("ensure dirs");

        let saved = save_skill_in_paths(
            &paths,
            "my-skill",
            "---\nname: my-skill\ndescription: demo\n---\n# Body",
        )
        .expect("save user skill");
        assert_eq!(saved.source, "user");
        assert!(paths.skills_dir.join("my-skill").join("SKILL.md").is_file());

        // Also place a skill inside an external plugin directory
        let plugin_dir = paths.plugins_dir.join("demo-ext");
        std::fs::create_dir_all(plugin_dir.join("skills").join("ext-helper"))
            .expect("mkdir ext skill");
        std::fs::write(
            plugin_dir.join("manifest.json"),
            r#"{"id":"demo-ext","name":"Demo Ext","version":"1.0.0"}"#,
        )
        .expect("manifest");
        std::fs::write(plugin_dir.join("index.js"), "export default { setup() {} }")
            .expect("entry");
        std::fs::write(
            plugin_dir
                .join("skills")
                .join("ext-helper")
                .join("SKILL.md"),
            "---\nname: ext-helper\ndescription: from plugin\n---\nHelp",
        )
        .expect("ext skill");

        let skills = list_skills_in_paths(&paths);
        assert_eq!(skills.len(), 2);
        assert!(skills
            .iter()
            .any(|s| s.dir_name == "my-skill" && s.source == "user"));
        assert!(skills.iter().any(|s| {
            s.dir_name == "ext-helper"
                && s.source == "plugin"
                && s.plugin_id.as_deref() == Some("demo-ext")
        }));

        delete_skill_in_paths(&paths, "my-skill").expect("delete");
        assert!(!paths.skills_dir.join("my-skill").exists());
        assert!(save_skill_in_paths(&paths, "../bad", "nope").is_err());

        let _ = std::fs::remove_dir_all(&root);
    }
}
