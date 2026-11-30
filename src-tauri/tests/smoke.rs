use serde_json::json;
use tauri_app_lib::error::AppError;
use tauri_app_lib::plugins::manifest::{self, PluginRuntime};
use tauri_app_lib::plugins::{registry, storage};
use tauri_app_lib::utils::paths::AppPaths;
use tauri_app_lib::utils::validation::{validate_filename, validate_safe_id};
use tempfile::tempdir;

#[test]
fn app_paths_and_plugin_storage_smoke() {
    let root = tempdir().expect("create temp dir");
    let paths = AppPaths::from_root(root.path().to_path_buf(), None, true);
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
    assert_eq!(found[0].runtime, PluginRuntime::Esm);
    assert!(registry::resolve_plugin_dir(&paths, "hello-smoke").is_some());

    // Disable plugin and verify protocol lookup blocks it
    registry::set_plugin_enabled(&paths, "hello-smoke", false).expect("disable");
    assert!(registry::resolve_plugin_dir(&paths, "hello-smoke").is_none());

    // Manifest & validation security checks
    assert!(matches!(
        manifest::validate_plugin_id("../evil"),
        Err(AppError::Validation(_))
    ));
    assert!(matches!(
        manifest::resolve_safe_plugin_file(&plugin_dir, "../secret.js"),
        Err(AppError::PathEscape(_))
    ));
    assert!(validate_safe_id("valid-slug_1", "test").is_ok());
    assert!(validate_filename("crash-1.json").is_ok());
    assert!(validate_filename("../evil.json").is_err());

    // Scoped KV storage set/get/remove
    storage::set_value(&paths, "hello-smoke", "theme", json!("dark")).expect("set");
    assert_eq!(
        storage::get_value(&paths, "hello-smoke", "theme").expect("get"),
        Some(json!("dark"))
    );
    storage::remove_value(&paths, "hello-smoke", "theme").expect("remove");
    assert_eq!(
        storage::get_value(&paths, "hello-smoke", "theme").expect("get after remove"),
        None
    );
}
