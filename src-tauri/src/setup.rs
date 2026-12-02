//! Application setup, plugin registration, logging, and lifecycle hooks.

use std::sync::Mutex;
use std::time::Duration;
use tauri::{App, AppHandle, Manager, RunEvent, WindowEvent};

use crate::commands::startup::{self, SetupState, StartupTask};
use crate::utils::paths::AppPaths;
use crate::utils::window_placement;

const SPLASH_WATCHDOG_TIMEOUT: Duration = Duration::from_secs(8);

/// Registers all desktop and cross-platform Tauri plugins in the required order.
pub fn register_plugins(mut builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
    // Single-instance MUST be registered first so secondary launches focus the existing window.
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            focus_existing_window(app);
        }));
    }

    // Window state excludes VISIBLE and splashscreen so `main` remains hidden until startup finishes.
    #[cfg(desktop)]
    {
        use tauri_plugin_window_state::StateFlags;
        builder = builder.plugin(
            tauri_plugin_window_state::Builder::new()
                .with_denylist(&["splashscreen"])
                .with_state_flags(StateFlags::all().difference(StateFlags::VISIBLE))
                .build(),
        );
    }

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }

    builder
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(build_log_plugin())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_os::init())
}

#[cfg(desktop)]
fn focus_existing_window(app: &AppHandle) {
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
}

fn build_log_plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    #[allow(unused_mut)]
    let mut targets = vec![
        tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
        #[cfg(target_os = "macos")]
        tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::LogDir { file_name: None }),
    ];

    // Excluded on Linux where WebKitGTK webview does not exist during setup(), avoiding IPC deadlock.
    #[cfg(not(target_os = "linux"))]
    targets.push(tauri_plugin_log::Target::new(
        tauri_plugin_log::TargetKind::Webview,
    ));

    let level = if cfg!(debug_assertions) {
        log::LevelFilter::Debug
    } else {
        log::LevelFilter::Info
    };

    tauri_plugin_log::Builder::new()
        .level(level)
        .targets(targets)
        .build()
}

/// Initializes managed paths, window decorations, and splashscreen handoff coordination.
pub fn initialize_app(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    log::info!("Application starting up");
    log::debug!(
        "App handle initialized for package: {}",
        app.package_info().name
    );

    let placement_marker = match AppPaths::resolve(app.handle()) {
        Ok(paths) => {
            let marker = paths.data_dir.join("window-placed.marker");
            app.manage(paths);
            Some(marker)
        }
        Err(err) => {
            log::warn!("Failed to initialize app workspace directories: {err}");
            None
        }
    };

    if let Some(splash) = app.get_webview_window("splashscreen") {
        window_placement::center_on_primary_monitor(app.handle(), &splash);
    }

    if let Some(window) = app.get_webview_window("main") {
        // Use custom frameless title bar on Windows/macOS; keep native decorations on Linux.
        #[cfg(not(target_os = "linux"))]
        if let Err(err) = window.set_decorations(false) {
            log::warn!("Failed to disable native window decorations: {err}");
        }

        window_placement::ensure_initial_or_valid_main_placement(
            app.handle(),
            &window,
            placement_marker.as_deref(),
        );
    }

    spawn_backend_startup_task(app.handle().clone());
    spawn_splash_watchdog(app.handle().clone());

    // Application menu is built from JS for i18n support (see src/core/tauri/menu.ts).
    Ok(())
}

fn spawn_backend_startup_task(handle: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let state = handle.state::<Mutex<SetupState>>();
        if let Err(err) = startup::set_complete(handle.clone(), state, StartupTask::Backend).await {
            log::warn!("Failed to mark backend startup complete: {err}");
        }
    });
}

fn spawn_splash_watchdog(handle: AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(SPLASH_WATCHDOG_TIMEOUT);
        let should_reveal = handle
            .state::<Mutex<SetupState>>()
            .lock()
            .map(|mut guard| guard.force_complete())
            .unwrap_or(false);
        if should_reveal {
            log::warn!("Splashscreen timeout reached — forcing main window reveal");
            startup::reveal_main_window(&handle);
        }
    });
}

/// Handles platform lifecycle events on the Tauri run loop.
pub fn handle_run_event(app_handle: &AppHandle, event: &RunEvent) {
    match event {
        // macOS: Hide main window on close so Dock reopen continues to work.
        #[cfg(target_os = "macos")]
        RunEvent::WindowEvent {
            label,
            event: WindowEvent::CloseRequested { api, .. },
            ..
        } if label == "main" => {
            api.prevent_close();

            use tauri_plugin_window_state::{AppHandleExt, StateFlags};
            if let Err(err) = app_handle.save_window_state(StateFlags::all()) {
                log::warn!("Failed to save window state: {err}");
            }

            if let Some(window) = app_handle.get_webview_window("main") {
                let _ = window.hide();
                log::info!("Main window hidden");
            }
        }

        // macOS: Reopen hidden main window when Dock icon is clicked.
        #[cfg(target_os = "macos")]
        RunEvent::Reopen { .. } => {
            if let Some(window) = app_handle.get_webview_window("main") {
                if !window.is_visible().unwrap_or(true) {
                    let _ = window.show();
                    use tauri_plugin_window_state::{StateFlags, WindowExt};
                    let _ = window.restore_state(StateFlags::all());
                    let _ = window.set_focus();
                    log::info!("Main window reopened from dock");
                }
            }
        }

        RunEvent::Exit => {
            log::info!("Application exiting — performing cleanup");
            log::info!("Cleanup complete");
        }

        _ => {
            let _ = (app_handle, std::any::type_name::<WindowEvent>());
        }
    }
}
