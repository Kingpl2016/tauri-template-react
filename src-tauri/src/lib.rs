//! Tauri application library entry point.

pub mod bindings;
mod commands;
pub mod error;
pub mod plugins;
mod setup;
pub mod utils;

use std::sync::Mutex;

/// Application entry point. Sets up plugins, managed state, custom protocols, and commands.
pub fn run() {
    let builder = bindings::generate_bindings();

    #[cfg(debug_assertions)]
    bindings::export_ts_bindings();

    setup::register_plugins(tauri::Builder::default())
        .manage(Mutex::new(commands::startup::SetupState::default()))
        .register_uri_scheme_protocol("plugin", |ctx, request| {
            plugins::protocol::handle_plugin_protocol(ctx.app_handle(), request)
        })
        .setup(setup::initialize_app)
        .invoke_handler(builder.invoke_handler())
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| setup::handle_run_event(app_handle, &event));
}
