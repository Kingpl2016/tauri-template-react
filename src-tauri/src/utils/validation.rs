//! Shared input validation helpers for safe filesystem paths and identifiers.

use regex::Regex;
use std::sync::LazyLock;

use crate::error::{AppError, AppResult};

static SAFE_ID_PATTERN: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-z0-9][a-z0-9_-]{0,63}$").expect("Failed to compile safe id regex")
});

static FILENAME_PATTERN: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-zA-Z0-9_-]+(\.[a-zA-Z0-9]+)?$")
        .expect("Failed to compile filename regex pattern")
});

/// Validates a lowercase slug identifier (`^[a-z0-9][a-z0-9_-]{0,63}$`).
pub fn validate_safe_id(value: &str, label: &str) -> AppResult<()> {
    if !SAFE_ID_PATTERN.is_match(value) {
        return Err(AppError::Validation(format!(
            "Invalid {label} '{value}': must match ^[a-z0-9][a-z0-9_-]{{0,63}}$"
        )));
    }
    Ok(())
}

/// Validates a filename for safe filesystem operations.
/// Only allows alphanumeric characters, dashes, underscores, and a single extension.
pub fn validate_filename(filename: &str) -> AppResult<()> {
    if filename.is_empty() {
        return Err(AppError::Validation("Filename cannot be empty".to_string()));
    }

    if filename.chars().count() > 100 {
        return Err(AppError::Validation(
            "Filename too long (max 100 characters)".to_string(),
        ));
    }

    if !FILENAME_PATTERN.is_match(filename) {
        return Err(AppError::Validation(
            "Invalid filename: only alphanumeric characters, dashes, underscores, and dots allowed"
                .to_string(),
        ));
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_safe_id() {
        assert!(validate_safe_id("hello-world_1", "plugin id").is_ok());
        assert!(validate_safe_id("../evil", "plugin id").is_err());
        assert!(validate_safe_id("BadUpper", "plugin id").is_err());
        assert!(validate_safe_id("", "plugin id").is_err());
    }

    #[test]
    fn validates_filename() {
        assert!(validate_filename("crash-123.json").is_ok());
        assert!(validate_filename("draft_01").is_ok());
        assert!(validate_filename("").is_err());
        assert!(validate_filename("../evil").is_err());
        assert!(validate_filename("a.b.c").is_err());
    }
}
