// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri_app_lib::run()
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_temp_dir(name: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("time")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("tauri-bin-test-{name}-{nanos}"));
        std::fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    #[test]
    #[ignore]
    fn export_bindings() {
        tauri_app_lib::bindings::export_ts_bindings();
    }

    #[test]
    fn app_paths_and_plugin_storage_smoke() {
        use serde_json::json;
        use tauri_app_lib::plugins::{manifest, registry, storage};
        use tauri_app_lib::utils::paths::AppPaths;

        let root = unique_temp_dir("smoke");
        let paths = AppPaths::from_root(root.clone(), None, true);
        paths.ensure_dirs().expect("ensure dirs");

        assert!(paths.plugins_dir.is_dir());
        assert!(paths.skills_dir.is_dir());
        assert!(paths.config_dir.is_dir());
        assert!(paths.plugin_data_dir.is_dir());

        // Write a minimal plugin and scan it
        let plugin_dir = paths.plugins_dir.join("hello-smoke");
        std::fs::create_dir_all(&plugin_dir).expect("mkdir plugin");
        std::fs::write(
            plugin_dir.join("manifest.json"),
            r#"{"id":"hello-smoke","name":"Hello Smoke","version":"1.0.0"}"#,
        )
        .expect("write manifest");
        std::fs::write(plugin_dir.join("index.js"), "export default { setup() {} }")
            .expect("write entry");

        let found = registry::list_external_plugins(&paths);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].manifest.id, "hello-smoke");
        assert!(found[0].enabled);
        assert_eq!(found[0].runtime, "esm");

        // Disable plugin and verify protocol lookup blocks it
        registry::set_plugin_enabled(&paths, "hello-smoke", false).expect("disable");
        assert!(registry::resolve_plugin_dir(&paths, "hello-smoke").is_none());

        // Manifest security check
        assert!(manifest::validate_plugin_id("../evil").is_err());

        // Scoped KV storage
        storage::set_value(&paths, "hello-smoke", "theme", json!("dark")).expect("set");
        assert_eq!(
            storage::get_value(&paths, "hello-smoke", "theme").expect("get"),
            Some(json!("dark"))
        );

        let _ = std::fs::remove_dir_all(&root);
    }
}
