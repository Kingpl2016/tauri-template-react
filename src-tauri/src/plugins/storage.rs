//! Isolated JSON KV storage per plugin (`<data_dir>/plugins/<plugin_id>.json`).

use serde_json::{Map, Value};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use crate::error::{AppError, AppResult};
use crate::plugins::manifest::validate_plugin_id;
use crate::utils::fs::{read_json_optional, write_json_bounded};
use crate::utils::paths::AppPaths;

const MAX_PLUGIN_STORAGE_BYTES: usize = 5 * 1024 * 1024; // 5 MB per plugin

static STORAGE_LOCK: Mutex<()> = Mutex::new(());

fn storage_file(paths: &AppPaths, plugin_id: &str) -> AppResult<PathBuf> {
    validate_plugin_id(plugin_id)?;
    Ok(paths.plugin_data_dir.join(format!("{plugin_id}.json")))
}

fn read_map(path: &Path) -> AppResult<Map<String, Value>> {
    Ok(read_json_optional(path, "plugin storage")?.unwrap_or_default())
}

fn write_map(path: &Path, map: &Map<String, Value>) -> AppResult<()> {
    write_json_bounded(path, map, Some(MAX_PLUGIN_STORAGE_BYTES), "Plugin storage")
}

pub fn get_value(paths: &AppPaths, plugin_id: &str, key: &str) -> AppResult<Option<Value>> {
    let path = storage_file(paths, plugin_id)?;
    let _guard = STORAGE_LOCK
        .lock()
        .map_err(|_| AppError::LockPoisoned("plugin storage"))?;
    let map = read_map(&path)?;
    Ok(map.get(key).cloned())
}

pub fn set_value(paths: &AppPaths, plugin_id: &str, key: &str, value: Value) -> AppResult<()> {
    if key.is_empty() || key.len() > 256 {
        return Err(AppError::Validation(
            "Storage key must be 1..=256 bytes".to_string(),
        ));
    }
    let path = storage_file(paths, plugin_id)?;
    let _guard = STORAGE_LOCK
        .lock()
        .map_err(|_| AppError::LockPoisoned("plugin storage"))?;
    let mut map = read_map(&path)?;
    map.insert(key.to_string(), value);
    write_map(&path, &map)
}

pub fn remove_value(paths: &AppPaths, plugin_id: &str, key: &str) -> AppResult<()> {
    let path = storage_file(paths, plugin_id)?;
    let _guard = STORAGE_LOCK
        .lock()
        .map_err(|_| AppError::LockPoisoned("plugin storage"))?;
    if !path.is_file() {
        return Ok(());
    }
    let mut map = read_map(&path)?;
    if map.remove(key).is_some() {
        write_map(&path, &map)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use tempfile::tempdir;

    #[test]
    fn reads_writes_and_removes_scoped_keys() {
        let root = tempdir().expect("create temp dir");
        let paths = AppPaths::from_root(root.path().to_path_buf(), None, true);
        paths.ensure_dirs().expect("ensure dirs");

        set_value(&paths, "demo-plugin", "count", json!(42)).expect("set");
        assert_eq!(
            get_value(&paths, "demo-plugin", "count").expect("get"),
            Some(json!(42))
        );

        remove_value(&paths, "demo-plugin", "count").expect("remove");
        assert_eq!(
            get_value(&paths, "demo-plugin", "count").expect("get after remove"),
            None
        );
    }
}
