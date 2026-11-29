//! Isolated JSON KV storage per plugin (`<data_dir>/plugins/<plugin_id>.json`).

use serde_json::{Map, Value};
use std::path::{Path, PathBuf};

use crate::plugins::manifest::validate_plugin_id;
use crate::utils::fs::atomic_write_string;
use crate::utils::paths::AppPaths;

const MAX_PLUGIN_STORAGE_BYTES: usize = 5 * 1024 * 1024; // 5 MB per plugin

fn storage_file(paths: &AppPaths, plugin_id: &str) -> Result<PathBuf, String> {
    validate_plugin_id(plugin_id)?;
    Ok(paths.plugin_data_dir.join(format!("{plugin_id}.json")))
}

fn read_map(path: &Path) -> Result<Map<String, Value>, String> {
    if !path.is_file() {
        return Ok(Map::new());
    }
    let raw =
        std::fs::read_to_string(path).map_err(|e| format!("Failed to read plugin storage: {e}"))?;
    if raw.trim().is_empty() {
        return Ok(Map::new());
    }
    serde_json::from_str::<Map<String, Value>>(&raw)
        .map_err(|e| format!("Corrupted plugin storage JSON: {e}"))
}

fn write_map(path: &Path, map: &Map<String, Value>) -> Result<(), String> {
    let content = serde_json::to_string_pretty(map)
        .map_err(|e| format!("Failed to serialize plugin storage: {e}"))?;

    if content.len() > MAX_PLUGIN_STORAGE_BYTES {
        return Err(format!(
            "Plugin storage quota exceeded (max {MAX_PLUGIN_STORAGE_BYTES} bytes)"
        ));
    }

    atomic_write_string(path, &content)
}

pub fn get_value(paths: &AppPaths, plugin_id: &str, key: &str) -> Result<Option<Value>, String> {
    let path = storage_file(paths, plugin_id)?;
    let map = read_map(&path)?;
    Ok(map.get(key).cloned())
}

pub fn set_value(paths: &AppPaths, plugin_id: &str, key: &str, value: Value) -> Result<(), String> {
    if key.is_empty() || key.len() > 256 {
        return Err("Storage key must be 1..=256 bytes".to_string());
    }
    let path = storage_file(paths, plugin_id)?;
    let mut map = read_map(&path)?;
    map.insert(key.to_string(), value);
    write_map(&path, &map)
}

pub fn remove_value(paths: &AppPaths, plugin_id: &str, key: &str) -> Result<(), String> {
    let path = storage_file(paths, plugin_id)?;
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
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn reads_writes_and_removes_scoped_keys() {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("time")
            .as_nanos();
        let root = std::env::temp_dir().join(format!("tauri-kv-test-{nanos}"));
        let paths = AppPaths::from_root(root.clone(), None, true);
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

        let _ = std::fs::remove_dir_all(&root);
    }
}
