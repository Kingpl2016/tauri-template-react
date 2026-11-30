//! Shared backend error types for internal operations and command boundaries.

use std::path::Path;
use thiserror::Error;

/// Unified application error used across internal modules.
#[derive(Debug, Error)]
pub enum AppError {
    #[error("{context}: {source}")]
    Io {
        context: String,
        #[source]
        source: std::io::Error,
    },

    #[error("{context}: {source}")]
    Json {
        context: String,
        #[source]
        source: serde_json::Error,
    },

    #[error("{0}")]
    Validation(String),

    #[error("{0}")]
    PathEscape(String),

    #[error("{0}")]
    NotFound(String),

    #[error("{resource} exceeds maximum allowed size ({max_bytes} bytes)")]
    QuotaExceeded {
        resource: &'static str,
        max_bytes: u64,
    },

    #[error("Internal lock poisoned: {0}")]
    LockPoisoned(&'static str),

    #[error("{0}")]
    External(String),
}

pub type AppResult<T> = Result<T, AppError>;

impl AppError {
    pub fn io(context: impl Into<String>, source: std::io::Error) -> Self {
        Self::Io {
            context: context.into(),
            source,
        }
    }

    pub fn json(context: impl Into<String>, source: serde_json::Error) -> Self {
        Self::Json {
            context: context.into(),
            source,
        }
    }

    pub fn io_path(action: &str, path: &Path, source: std::io::Error) -> Self {
        Self::io(format!("{action} {}", path.display()), source)
    }

    pub fn json_path(action: &str, path: &Path, source: serde_json::Error) -> Self {
        Self::json(format!("{action} {}", path.display()), source)
    }
}

impl From<AppError> for String {
    fn from(err: AppError) -> Self {
        err.to_string()
    }
}
