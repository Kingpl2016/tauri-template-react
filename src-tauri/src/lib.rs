//! Tauri application library entry point.
//!
//! This module serves as the main entry point for the Tauri application.
//! Command implementations are organized in the `commands` module,
//! and shared types are in the `types` module.

pub mod bindings;
mod commands;
pub mod plugins;
pub mod types;
pub mod utils;

use std::sync::Mutex;
use std::time::Duration;
use tauri::{Manager, RunEvent, WindowEvent};
use utils::paths::AppPaths;

/// Application entry point. Sets up all plugins and initializes the app.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = bindings::generate_bindings();

    // Export TypeScript bindings in debug builds
    #[cfg(debug_assertions)]
    bindings::export_ts_bindings();

    // Build with common plugins
    let mut app_builder = tauri::Builder::default();

    // Single instance plugin must be registered FIRST
    // When user tries to open a second instance, focus the existing window instead
    #[cfg(desktop)]
    {
        app_builder = app_builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                if window.is_visible().unwrap_or(false) {
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                    return;
                }
            }
            if let Some(splash) = app.get_webview_window("splashscreen") {
                let _ = splash.set_focus();
            }
        }));
    }

    // Window state plugin - saves/restores window position and size.
    // Exclude `VISIBLE` and the `splashscreen` window so `main` stays hidden until ready.
    #[cfg(desktop)]
    {
        use tauri_plugin_window_state::StateFlags;
        app_builder = app_builder.plugin(
            tauri_plugin_window_state::Builder::new()
                .with_denylist(&["splashscreen"])
                .with_state_flags(StateFlags::all().difference(StateFlags::VISIBLE))
                .build(),
        );
    }

    // Updater plugin for in-app updates
    #[cfg(desktop)]
    {
        app_builder = app_builder.plugin(tauri_plugin_updater::Builder::new().build());
    }

    app_builder = app_builder
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        .plugin({
            #[allow(unused_mut)]
            let mut targets = vec![
                // Always log to stdout for development
                tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
                // Log to system logs on macOS (appears in Console.app)
                #[cfg(target_os = "macos")]
                tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::LogDir {
                    file_name: None,
                }),
            ];
            // Log to webview console — excluded on Linux where the WebKitGTK webview
            // doesn't exist during setup(), causing app.emit() to deadlock on the IPC socket.
            #[cfg(not(target_os = "linux"))]
            targets.push(tauri_plugin_log::Target::new(
                tauri_plugin_log::TargetKind::Webview,
            ));
            tauri_plugin_log::Builder::new()
                // Use Debug level in development, Info in production
                .level(if cfg!(debug_assertions) {
                    log::LevelFilter::Debug
                } else {
                    log::LevelFilter::Info
                })
                .targets(targets)
                .build()
        });

    // macOS: Add NSPanel plugin for native panel behavior
    #[cfg(target_os = "macos")]
    {
        app_builder = app_builder.plugin(tauri_nspanel::init());
    }

    app_builder
        .manage(Mutex::new(commands::startup::SetupState::default()))
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_os::init())
        .register_uri_scheme_protocol("plugin", |ctx, request| {
            plugins::protocol::handle_plugin_protocol(ctx.app_handle(), request)
        })
        .setup(|app| {
            log::info!("Application starting up");
            log::debug!(
                "App handle initialized for package: {}",
                app.package_info().name
            );

            match AppPaths::resolve(app.handle()) {
                Ok(paths) => {
                    app.manage(paths);
                }
                Err(err) => {
                    log::warn!("Failed to initialize app workspace directories: {err}");
                }
            }

            // Use custom frameless title bar on Windows/macOS; keep native decorations on Linux
            #[cfg(not(target_os = "linux"))]
            if let Some(window) = app.get_webview_window("main") {
                if let Err(err) = window.set_decorations(false) {
                    log::warn!("Failed to disable native window decorations: {err}");
                }
            }

            // Run backend startup coordination asynchronously so the splashscreen paints immediately.
            let backend_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let state = backend_handle.state::<Mutex<commands::startup::SetupState>>();
                if let Err(err) = commands::startup::set_complete(
                    backend_handle.clone(),
                    state,
                    "backend".to_string(),
                )
                .await
                {
                    log::warn!("Failed to mark backend startup complete: {err}");
                }
            });

            // Fallback watchdog: never leave the user stuck on splashscreen if frontend fails to signal.
            let watchdog_handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(8));
                let should_reveal = watchdog_handle
                    .state::<Mutex<commands::startup::SetupState>>()
                    .lock()
                    .map(|mut guard| guard.force_complete())
                    .unwrap_or(false);
                if should_reveal {
                    log::warn!("Splashscreen timeout reached — forcing main window reveal");
                    commands::startup::reveal_main_window(&watchdog_handle);
                }
            });

            // NOTE: Application menu is built from JavaScript for i18n support
            // See src/core/tauri/menu.ts for the menu implementation

            Ok(())
        })
        .invoke_handler(builder.invoke_handler())
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app_handle, event| match &event {
            // macOS: Hide the main window instead of quitting so the dock icon can reopen it
            // and the quick-pane shortcut works independently of the main window.
            // On other platforms, the close proceeds normally and the app exits.
            RunEvent::WindowEvent {
                label,
                event: WindowEvent::CloseRequested { api, .. },
                ..
            } if label == "main" => {
                #[cfg(target_os = "macos")]
                {
                    api.prevent_close();

                    // Save window state before hiding
                    use tauri_plugin_window_state::{AppHandleExt, StateFlags};
                    if let Err(e) = app_handle.save_window_state(StateFlags::all()) {
                        log::warn!("Failed to save window state: {e}");
                    }

                    // Hide the window, not the app. app_handle.hide() calls NSApplication.hide()
                    // which sets system-level hidden state — showing an NSPanel while hidden
                    // causes macOS to unhide the entire app, including the main window.
                    if let Some(window) = app_handle.get_webview_window("main") {
                        let _ = window.hide();
                        log::info!("Main window hidden");
                    }
                }
            }

            // macOS: Dock icon clicked — reopen the main window if it was hidden
            #[cfg(target_os = "macos")]
            RunEvent::Reopen { .. } => {
                if let Some(window) = app_handle.get_webview_window("main") {
                    if !window.is_visible().unwrap_or(true) {
                        let _ = window.show();

                        // The window-state plugin only auto-restores on app startup, not after
                        // a hide/show cycle. Without this the window can appear at stale coords.
                        use tauri_plugin_window_state::{StateFlags, WindowExt};
                        let _ = window.restore_state(StateFlags::all());

                        let _ = window.set_focus();
                        log::info!("Main window reopened from dock");
                    }
                }
            }

            // Cleanup on actual exit (Cmd+Q, menu Quit, or window close on non-macOS).
            // RunEvent::Exit fires reliably before the process exits, unlike ExitRequested
            // which doesn't fire for Cmd+Q on macOS (tauri-apps/tauri#9198).
            RunEvent::Exit => {
                log::info!("Application exiting — performing cleanup");
                log::info!("Cleanup complete");
            }

            _ => {}
        });
}
