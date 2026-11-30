//! Tauri commands for portable `config/` JSON files and `skills/` (`SKILL.md`) management.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use specta::Type;
use std::path::{Path, PathBuf};
use tauri::AppHandle;

use crate::commands::run_blocking;
use crate::error::{AppError, AppResult};
use crate::plugins::registry::list_external_plugins;
use crate::utils::fs::{atomic_write_string, read_json_optional, write_json_bounded};
use crate::utils::opener::open_directory;
use crate::utils::paths::AppPaths;
use crate::utils::validation::validate_safe_id;

const MAX_CONFIG_BYTES: usize = 5 * 1024 * 1024;
const MAX_SKILL_BYTES: usize = 512 * 1024;

/// Origin of a discovered `SKILL.md` entry.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "lowercase")]
pub enum SkillSource {
    User,
    Plugin,
}

/// Discovered `SKILL.md` entry in `<skills_dir>` or an enabled plugin's `skills/` directory.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct SkillFileEntry {
    pub dir_name: String,
    pub raw_content: String,
    pub source: SkillSource,
    pub dir_path: String,
    pub plugin_id: Option<String>,
}

fn config_file_path(paths: &AppPaths, name: &str) -> AppResult<PathBuf> {
    validate_safe_id(name, "config name")?;
    Ok(paths.config_dir.join(format!("{name}.json")))
}

pub fn read_config_in_paths(paths: &AppPaths, name: &str) -> AppResult<Option<Value>> {
    let path = config_file_path(paths, name)?;
    read_json_optional(&path, "config")
}

pub fn write_config_in_paths(paths: &AppPaths, name: &str, value: &Value) -> AppResult<()> {
    let path = config_file_path(paths, name)?;
    write_json_bounded(&path, value, Some(MAX_CONFIG_BYTES), "Config file")
}

fn scan_skills_root(
    skills_root: &Path,
    source: SkillSource,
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
        if validate_safe_id(dir_name, "skill dir").is_err() {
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
                source,
                dir_path: dir_path.to_string_lossy().into_owned(),
                plugin_id: plugin_id.map(str::to_string),
            });
        }
    }
}

pub fn list_skills_in_paths(paths: &AppPaths) -> Vec<SkillFileEntry> {
    let mut results = Vec::new();
    scan_skills_root(&paths.skills_dir, SkillSource::User, None, &mut results);

    for plugin in list_external_plugins(paths) {
        if !plugin.enabled {
            continue;
        }
        let plugin_skills_dir = PathBuf::from(&plugin.dir_path).join("skills");
        scan_skills_root(
            &plugin_skills_dir,
            SkillSource::Plugin,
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
) -> AppResult<SkillFileEntry> {
    validate_safe_id(dir_name, "skill dir")?;
    if content.len() > MAX_SKILL_BYTES {
        return Err(AppError::QuotaExceeded {
            resource: "Skill file",
            max_bytes: MAX_SKILL_BYTES as u64,
        });
    }
    let skill_dir = paths.skills_dir.join(dir_name);
    std::fs::create_dir_all(&skill_dir)
        .map_err(|e| AppError::io_path("Failed to create skill directory", &skill_dir, e))?;
    let skill_file = skill_dir.join("SKILL.md");
    atomic_write_string(&skill_file, content)?;

    Ok(SkillFileEntry {
        dir_name: dir_name.to_string(),
        raw_content: content.to_string(),
        source: SkillSource::User,
        dir_path: skill_dir.to_string_lossy().into_owned(),
        plugin_id: None,
    })
}

pub fn delete_skill_in_paths(paths: &AppPaths, dir_name: &str) -> AppResult<()> {
    validate_safe_id(dir_name, "skill dir")?;
    let skill_dir = paths.skills_dir.join(dir_name);
    if skill_dir.is_dir() {
        std::fs::remove_dir_all(&skill_dir)
            .map_err(|e| AppError::io_path("Failed to delete skill directory", &skill_dir, e))?;
    }
    Ok(())
}

/// Reads `<config_dir>/<name>.json`.
#[tauri::command]
#[specta::specta]
pub async fn read_config_file(app: AppHandle, name: String) -> Result<Option<Value>, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || read_config_in_paths(&paths, &name)).await
}

/// Atomically writes `<config_dir>/<name>.json`.
#[tauri::command]
#[specta::specta]
pub async fn write_config_file(app: AppHandle, name: String, value: Value) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || write_config_in_paths(&paths, &name, &value)).await
}

/// Opens the `<config_dir>` folder in the OS file manager.
#[tauri::command]
#[specta::specta]
pub async fn open_config_dir(app: AppHandle) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    open_directory(&app, &paths.config_dir, "config").map_err(Into::into)
}

/// Lists all `SKILL.md` files in `<skills_dir>` and enabled external plugins' `skills/` folders.
#[tauri::command]
#[specta::specta]
pub async fn list_skills(app: AppHandle) -> Result<Vec<SkillFileEntry>, String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || Ok(list_skills_in_paths(&paths))).await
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
    run_blocking(move || save_skill_in_paths(&paths, &dir_name, &content)).await
}

/// Deletes `<skills_dir>/<dir_name>`.
#[tauri::command]
#[specta::specta]
pub async fn delete_skill(app: AppHandle, dir_name: String) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || delete_skill_in_paths(&paths, &dir_name)).await
}

/// Opens `<skills_dir>` in the OS file manager.
#[tauri::command]
#[specta::specta]
pub async fn open_skills_dir(app: AppHandle) -> Result<(), String> {
    let paths = AppPaths::get_or_resolve(&app)?;
    open_directory(&app, &paths.skills_dir, "skills").map_err(Into::into)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use tempfile::tempdir;

    #[test]
    fn reads_and_writes_portable_config_file() {
        let root = tempdir().expect("create temp dir");
        let paths = AppPaths::from_root(root.path().to_path_buf(), None, true);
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
    }

    #[test]
    fn saves_lists_and_deletes_skills_in_user_and_plugin_dirs() {
        let root = tempdir().expect("create temp dir");
        let paths = AppPaths::from_root(root.path().to_path_buf(), None, true);
        paths.ensure_dirs().expect("ensure dirs");

        let saved = save_skill_in_paths(
            &paths,
            "my-skill",
            "---\nname: my-skill\ndescription: demo\n---\n# Body",
        )
        .expect("save user skill");
        assert_eq!(saved.source, SkillSource::User);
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
            .any(|s| s.dir_name == "my-skill" && s.source == SkillSource::User));
        assert!(skills.iter().any(|s| {
            s.dir_name == "ext-helper"
                && s.source == SkillSource::Plugin
                && s.plugin_id.as_deref() == Some("demo-ext")
        }));

        delete_skill_in_paths(&paths, "my-skill").expect("delete");
        assert!(!paths.skills_dir.join("my-skill").exists());
        assert!(save_skill_in_paths(&paths, "../bad", "nope").is_err());
    }
}
