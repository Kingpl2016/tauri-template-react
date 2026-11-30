//! Preferences management commands.
//!
//! Handles loading and saving user preferences to disk.

use std::path::PathBuf;
use tauri::AppHandle;

use crate::types::{
    validate_accent_color, validate_canvas_style, validate_log_level, validate_string_input,
    validate_theme, validate_ui_density, AppPreferences,
};
use crate::utils::fs::atomic_write_string;
use crate::utils::paths::AppPaths;

/// Gets the path to the preferences file (`<config_dir>/preferences.json`).
fn get_preferences_path(app: &AppHandle) -> Result<PathBuf, String> {
    let paths = AppPaths::get_or_resolve(app)?;
    Ok(paths.config_dir.join("preferences.json"))
}

/// Simple greeting command for demonstration purposes.
#[tauri::command]
#[specta::specta]
pub fn greet(name: &str) -> Result<String, String> {
    // Input validation
    validate_string_input(name, 100, "Name").map_err(|e| {
        log::warn!("Invalid greet input: {e}");
        e
    })?;

    log::info!("Greeting user: {name}");
    Ok(format!("Hello, {name}! You've been greeted from Rust!"))
}

/// Loads user preferences from disk.
/// Returns default preferences if the file doesn't exist.
#[tauri::command]
#[specta::specta]
pub async fn load_preferences(app: AppHandle) -> Result<AppPreferences, String> {
    log::debug!("Loading preferences from disk");
    let prefs_path = get_preferences_path(&app)?;

    if !prefs_path.exists() {
        log::info!("Preferences file not found, using defaults");
        return Ok(AppPreferences::default());
    }

    let contents = std::fs::read_to_string(&prefs_path).map_err(|e| {
        log::error!("Failed to read preferences file: {e}");
        format!("Failed to read preferences file: {e}")
    })?;

    let preferences: AppPreferences = serde_json::from_str(&contents).map_err(|e| {
        log::error!("Failed to parse preferences JSON: {e}");
        format!("Failed to parse preferences: {e}")
    })?;

    log::info!("Successfully loaded preferences");
    Ok(preferences)
}

/// Saves user preferences to disk.
/// Uses atomic write (temp file + rename) to prevent corruption.
#[tauri::command]
#[specta::specta]
pub async fn save_preferences(app: AppHandle, preferences: AppPreferences) -> Result<(), String> {
    validate_theme(&preferences.theme)?;
    validate_canvas_style(&preferences.canvas_style)?;
    validate_accent_color(&preferences.accent_color)?;
    validate_ui_density(&preferences.ui_density)?;
    validate_log_level(&preferences.log_level)?;

    log::debug!("Saving preferences to disk: {preferences:?}");
    let prefs_path = get_preferences_path(&app)?;

    let json_content = serde_json::to_string_pretty(&preferences).map_err(|e| {
        log::error!("Failed to serialize preferences: {e}");
        format!("Failed to serialize preferences: {e}")
    })?;

    atomic_write_string(&prefs_path, &json_content)?;

    log::info!("Successfully saved preferences to {prefs_path:?}");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deserializes_legacy_preferences_with_defaults() {
        let legacy = r#"{"theme":"dark","language":"zh"}"#;
        let prefs: AppPreferences = serde_json::from_str(legacy).expect("legacy json");
        assert_eq!(prefs.theme, "dark");
        assert_eq!(prefs.language.as_deref(), Some("zh"));
        assert_eq!(prefs.canvas_style, "floating");
        assert_eq!(prefs.accent_color, "indigo");
        assert_eq!(prefs.ui_density, "default");
        assert!(!prefs.square_corners);
        assert!(prefs.restore_layout);
        assert!(prefs.auto_check_updates);
        assert!(prefs.notifications_enabled);
        assert!(!prefs.developer_mode);
        assert_eq!(prefs.log_level, "info");
    }
}
