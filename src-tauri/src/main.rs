// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri_app_lib::run();
}

#[cfg(test)]
mod tests {
    /// Generate TypeScript bindings with the binary's embedded Windows manifest.
    #[test]
    #[ignore]
    fn export_bindings() {
        tauri_app_lib::bindings::export_ts_bindings();
        println!("✓ TypeScript bindings exported to ../src/core/tauri/bindings.ts");
    }
}
