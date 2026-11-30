# Rust Architecture

Module organization and patterns for the Tauri backend.

## Module Structure

```
src-tauri/
├── src/
│   ├── main.rs          # Minimal binary entry point (calls lib::run())
│   ├── lib.rs           # Crate assembly & run loop wiring
│   ├── setup.rs         # Plugin registration, logging, startup hooks, RunEvent handling
│   ├── bindings.rs      # tauri-specta command registration & TS export
│   ├── error.rs         # Unified AppError domain error enum
│   ├── commands/        # Command handlers by domain (with spawn_blocking for file I/O)
│   │   ├── mod.rs
│   │   ├── notifications.rs
│   │   ├── plugins.rs
│   │   ├── preferences.rs
│   │   ├── recovery.rs
│   │   ├── startup.rs
│   │   └── workspace.rs
│   ├── plugins/         # External plugin subsystem
│   │   ├── mod.rs
│   │   ├── bridge.js    # Iframe RPC bridge injected into plugin HTML entries
│   │   ├── manifest.rs
│   │   ├── protocol.rs
│   │   ├── registry.rs
│   │   └── storage.rs
│   └── utils/           # Shared utility modules
│       ├── mod.rs
│       ├── fs.rs        # Atomic writes, bounded JSON helpers, directory copy
│       ├── opener.rs    # OS file manager directory opener
│       ├── paths.rs     # Portable-first AppPaths resolution
│       └── validation.rs# Safe slug & filename validation
└── tests/
    └── smoke.rs         # Integration smoke tests
```

## Adding New Commands

### 1. Create or update a command module

```rust
// src-tauri/src/commands/my_feature.rs
use tauri::AppHandle;

/// Brief description of what this command does.
#[tauri::command]
#[specta::specta]
pub fn my_command(app: AppHandle, input: String) -> Result<String, String> {
    // Implementation
    Ok(format!("Processed: {input}"))
}
```

### 2. Export from commands/mod.rs

```rust
pub mod my_feature;
```

### 3. Register in bindings.rs

```rust
pub fn generate_bindings() -> Builder<tauri::Wry> {
    use crate::commands::{my_feature, /* ... */};

    Builder::<tauri::Wry>::new().commands(collect_commands![
        my_feature::my_command,
        // ... other commands
    ])
}
```

### 4. Regenerate TypeScript bindings

```bash
npm run rust:bindings
```

## Type & Error Patterns

### Domain Types

Keep domain-specific types, defaults, and validators colocated with their command module (for example, `AppPreferences` in `commands/preferences.rs`, `RecoveryError` in `commands/recovery.rs`):

```rust
use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct MyData {
    pub field: String,
}
```

**Note:** `#[derive(Type)]` from specta is required for TypeScript generation.

### Internal Errors (`error.rs`) & Typed Command Errors

Internal modules (`utils/`, `plugins/`, domain helpers) return `AppResult<T>` (`Result<T, AppError>`) and convert cleanly at the Tauri command boundary (`From<AppError> for String`). For errors the frontend needs to branch on, expose a tagged enum:

```rust
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(tag = "type")]
pub enum MyError {
    NotFound,
    ValidationError { message: String },
    IoError { message: String },
}
```

The `#[serde(tag = "type")]` makes errors easy to match in TypeScript:

```typescript
if (error.type === 'ValidationError') {
  console.log(error.message)
}
```

### Shared Validation (`utils/validation.rs`)

Reusable path/slug and filename validators live in `utils/validation.rs`:

```rust
use crate::error::{AppError, AppResult};

pub fn validate_input(input: &str) -> AppResult<()> {
    if input.is_empty() {
        return Err(AppError::Validation("Input cannot be empty".to_string()));
    }
    Ok(())
}
```

## Platform-Specific Code

Use conditional compilation for platform-specific behavior:

```rust
#[cfg(target_os = "macos")]
fn macos_specific() { /* ... */ }

#[cfg(desktop)]
fn desktop_only() { /* ... */ }

#[cfg(not(target_os = "linux"))]
fn non_linux() { /* ... */ }
```

## Plugin Registration (`setup.rs`)

Plugins are registered in `src-tauri/src/setup.rs` (`register_plugins`) and wired in `lib.rs`:

```rust
// Desktop-only plugins
#[cfg(desktop)]
{
    app_builder = app_builder.plugin(tauri_plugin_window_state::Builder::new().build());
}

// All platforms
app_builder = app_builder
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_dialog::init())
```

**Order matters:** Single-instance plugin must be registered first.

## Conventions

| Pattern           | Example                                                       |
| ----------------- | ------------------------------------------------------------- |
| Command naming    | `snake_case` (`load_preferences`, not `loadPreferences`)      |
| Error returns     | `Result<T, String>` for simple errors, typed enum for complex |
| Logging           | Use `log::info!`, `log::debug!`, etc.                         |
| String formatting | `format!("{variable}")` not `format!("{}", variable)`         |
| App handle        | Pass `AppHandle` not `Window` when possible                   |

## Expanding This Architecture

When adding new features:

1. **New command domain?** Create new file in `commands/` and offload blocking file I/O with `commands::run_blocking`
2. **New shared errors or validators?** Add to `error.rs` or `utils/validation.rs`
3. **New plugin?** Register in `setup.rs` (`register_plugins`)
