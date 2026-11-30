//! Shared types and validation functions for the Tauri application.

use regex::Regex;
use serde::{Deserialize, Serialize};
use specta::Type;
use std::sync::LazyLock;

/// Maximum size for recovery data files (10MB)
pub const MAX_RECOVERY_DATA_BYTES: u32 = 10_485_760;

/// Pre-compiled regex pattern for filename validation.
/// Only allows alphanumeric characters, dashes, underscores, and a single extension.
pub static FILENAME_PATTERN: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-zA-Z0-9_-]+(\.[a-zA-Z0-9]+)?$")
        .expect("Failed to compile filename regex pattern")
});

// ============================================================================
// Preferences
// ============================================================================

/// Application preferences that persist to disk.
/// Only contains settings that should be saved between sessions.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct AppPreferences {
    #[serde(default = "default_theme")]
    pub theme: String,
    /// User's preferred language (e.g., "en", "zh")
    /// If None, uses system locale detection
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
            language: None, // None means use system locale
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

// ============================================================================
// Recovery Errors
// ============================================================================

/// Error types for recovery operations (typed for frontend matching)
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(tag = "type")]
pub enum RecoveryError {
    /// File does not exist (expected case, not a failure)
    FileNotFound,
    /// Filename validation failed
    ValidationError { message: String },
    /// Data exceeds size limit
    DataTooLarge { max_bytes: u32 },
    /// File system read/write error
    IoError { message: String },
    /// JSON serialization/deserialization error
    ParseError { message: String },
}

impl std::fmt::Display for RecoveryError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            RecoveryError::FileNotFound => write!(f, "File not found"),
            RecoveryError::ValidationError { message } => write!(f, "Validation error: {message}"),
            RecoveryError::DataTooLarge { max_bytes } => {
                write!(f, "Data too large (max {max_bytes} bytes)")
            }
            RecoveryError::IoError { message } => write!(f, "IO error: {message}"),
            RecoveryError::ParseError { message } => write!(f, "Parse error: {message}"),
        }
    }
}

// ============================================================================
// Validation Functions
// ============================================================================

/// Validates a filename for safe file system operations.
/// Only allows alphanumeric characters, dashes, underscores, and a single extension.
pub fn validate_filename(filename: &str) -> Result<(), String> {
    if filename.is_empty() {
        return Err("Filename cannot be empty".to_string());
    }

    if filename.chars().count() > 100 {
        return Err("Filename too long (max 100 characters)".to_string());
    }

    if !FILENAME_PATTERN.is_match(filename) {
        return Err(
            "Invalid filename: only alphanumeric characters, dashes, underscores, and dots allowed"
                .to_string(),
        );
    }

    Ok(())
}

/// Validates string input length (by character count, not bytes).
pub fn validate_string_input(input: &str, max_len: usize, field_name: &str) -> Result<(), String> {
    let char_count = input.chars().count();
    if char_count > max_len {
        return Err(format!("{field_name} too long (max {max_len} characters)"));
    }
    Ok(())
}

/// Validates theme value.
pub fn validate_theme(theme: &str) -> Result<(), String> {
    match theme {
        "light" | "dark" | "system" => Ok(()),
        _ => Err("Invalid theme: must be 'light', 'dark', or 'system'".to_string()),
    }
}

/// Validates canvas style value.
pub fn validate_canvas_style(style: &str) -> Result<(), String> {
    match style {
        "floating" | "flush" => Ok(()),
        _ => Err("Invalid canvas style: must be 'floating' or 'flush'".to_string()),
    }
}

/// Validates accent color preset value.
pub fn validate_accent_color(accent: &str) -> Result<(), String> {
    match accent {
        "indigo" | "emerald" | "violet" | "amber" | "rose" | "slate" => Ok(()),
        _ => Err("Invalid accent color preset".to_string()),
    }
}

/// Validates UI density preset value.
pub fn validate_ui_density(density: &str) -> Result<(), String> {
    match density {
        "compact" | "default" | "comfortable" => Ok(()),
        _ => Err("Invalid UI density: must be 'compact', 'default', or 'comfortable'".to_string()),
    }
}

/// Validates log level value.
pub fn validate_log_level(level: &str) -> Result<(), String> {
    match level {
        "error" | "warn" | "info" | "debug" => Ok(()),
        _ => Err("Invalid log level: must be 'error', 'warn', 'info', or 'debug'".to_string()),
    }
}
