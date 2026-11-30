//! Preferences management commands and domain schema.
//!
//! Handles loading, validating, and atomically saving user preferences to disk.

use serde::{Deserialize, Serialize};
use specta::Type;
use std::path::PathBuf;
use tauri::AppHandle;

use crate::commands::run_blocking;
use crate::error::{AppError, AppResult};
use crate::utils::fs::{read_json_optional, write_json_bounded};
use crate::utils::paths::AppPaths;

/// Application preferences that persist to disk.
/// Only contains settings that should be saved between sessions.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct AppPreferences {
    #[serde(default = "default_theme")]
    pub theme: String,
    /// User's preferred language (e.g., "en", "zh"). If None, uses system locale detection.
    #[serde(default)]
    pub language: Option<String>,
    #[serde(default = "default_canvas_style")]
    pub canvas_style: String,
    #[serde(default = "default_accent_color")]
    pub accent_color: String,
    #[serde(default = "default_ui_density")]
    pub ui_density: String,
    #[serde(default)]
    pub square_corners: bool,
    #[serde(default = "default_true")]
    pub restore_layout: bool,
    #[serde(default = "default_true")]
    pub auto_check_updates: bool,
    #[serde(default = "default_true")]
    pub notifications_enabled: bool,
    #[serde(default)]
    pub developer_mode: bool,
    #[serde(default = "default_log_level")]
    pub log_level: String,
}

fn default_theme() -> String {
    "system".to_string()
}

fn default_canvas_style() -> String {
    "floating".to_string()
}

fn default_accent_color() -> String {
    "indigo".to_string()
}

fn default_ui_density() -> String {
    "default".to_string()
}

fn default_log_level() -> String {
    "info".to_string()
}

fn default_true() -> bool {
    true
}

impl Default for AppPreferences {
    fn default() -> Self {
        Self {
            theme: default_theme(),
            language: None,
            canvas_style: default_canvas_style(),
            accent_color: default_accent_color(),
            ui_density: default_ui_density(),
            square_corners: false,
            restore_layout: true,
            auto_check_updates: true,
            notifications_enabled: true,
            developer_mode: false,
            log_level: default_log_level(),
        }
    }
}

fn validate_allowed(value: &str, allowed: &[&str], message: &str) -> AppResult<()> {
    if allowed.contains(&value) {
        Ok(())
    } else {
        Err(AppError::Validation(message.to_string()))
    }
}

impl AppPreferences {
    pub fn validate(&self) -> AppResult<()> {
        validate_allowed(
            &self.theme,
            &["light", "dark", "system"],
            "Invalid theme: must be 'light', 'dark', or 'system'",
        )?;
        validate_allowed(
            &self.canvas_style,
            &["floating", "flush"],
            "Invalid canvas style: must be 'floating' or 'flush'",
        )?;
        validate_allowed(
            &self.accent_color,
            &["indigo", "emerald", "violet", "amber", "rose", "slate"],
            "Invalid accent color preset",
        )?;
        validate_allowed(
            &self.ui_density,
            &["compact", "default", "comfortable"],
            "Invalid UI density: must be 'compact', 'default', or 'comfortable'",
        )?;
        validate_allowed(
            &self.log_level,
            &["error", "warn", "info", "debug"],
            "Invalid log level: must be 'error', 'warn', 'info', or 'debug'",
        )?;
        Ok(())
    }
}

fn preferences_path(paths: &AppPaths) -> PathBuf {
    paths.config_dir.join("preferences.json")
}

/// Loads user preferences from disk, returning defaults if absent.
#[tauri::command]
#[specta::specta]
pub async fn load_preferences(app: AppHandle) -> Result<AppPreferences, String> {
    log::debug!("Loading preferences from disk");
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || {
        let path = preferences_path(&paths);
        let prefs =
            read_json_optional::<AppPreferences>(&path, "preferences")?.unwrap_or_else(|| {
                log::info!("Preferences file not found, using defaults");
                AppPreferences::default()
            });
        log::info!("Successfully loaded preferences");
        Ok(prefs)
    })
    .await
}

/// Validates and atomically saves user preferences to disk.
#[tauri::command]
#[specta::specta]
pub async fn save_preferences(app: AppHandle, preferences: AppPreferences) -> Result<(), String> {
    preferences.validate()?;
    log::debug!("Saving preferences to disk: {preferences:?}");
    let paths = AppPaths::get_or_resolve(&app)?;
    run_blocking(move || {
        let path = preferences_path(&paths);
        write_json_bounded(&path, &preferences, None, "Preferences")?;
        log::info!("Successfully saved preferences to {path:?}");
        Ok(())
    })
    .await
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

    #[test]
    fn rejects_invalid_preference_fields() {
        let invalid = AppPreferences {
            theme: "neon".to_string(),
            ..AppPreferences::default()
        };
        assert!(matches!(invalid.validate(), Err(AppError::Validation(_))));
    }
}
