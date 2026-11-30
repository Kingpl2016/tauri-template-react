//! Startup coordination commands for splashscreen to main window handoff.

use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

/// Tracks backend and frontend readiness before revealing the main window.
#[derive(Debug, Default)]
pub struct SetupState {
    pub backend_done: bool,
    pub frontend_done: bool,
    pub completed: bool,
}

impl SetupState {
    /// Marks `task` (`"backend"` or `"frontend"`) complete.
    /// Returns `Ok(true)` once when both sides are complete and the handoff should happen.
    pub fn mark_complete(&mut self, task: &str) -> Result<bool, String> {
        match task {
            "backend" => self.backend_done = true,
            "frontend" => self.frontend_done = true,
            other => return Err(format!("Unknown startup task: {other}")),
        }

        if self.backend_done && self.frontend_done && !self.completed {
            self.completed = true;
            return Ok(true);
        }

        Ok(false)
    }

    /// Forces completion on timeout fallback if the handoff has not happened yet.
    pub fn force_complete(&mut self) -> bool {
        if self.completed {
            return false;
        }
        self.backend_done = true;
        self.frontend_done = true;
        self.completed = true;
        true
    }
}

/// Closes the splashscreen window and reveals + focuses the main window.
pub fn reveal_main_window(app: &AppHandle) {
    if let Some(splash) = app.get_webview_window("splashscreen") {
        if let Err(err) = splash.close() {
            log::warn!("Failed to close splashscreen window: {err}");
        }
    }

    if let Some(main) = app.get_webview_window("main") {
        if let Err(err) = main.show() {
            log::warn!("Failed to show main window: {err}");
        }
        if let Err(err) = main.set_focus() {
            log::warn!("Failed to focus main window: {err}");
        }
    }
}

/// Marks a startup phase (`"backend"` or `"frontend"`) as complete.
/// Once both phases complete, closes the splashscreen and shows the main window.
#[tauri::command]
#[specta::specta]
pub async fn set_complete(
    app: AppHandle,
    state: State<'_, Mutex<SetupState>>,
    task: String,
) -> Result<(), String> {
    let should_reveal = {
        let mut guard = state
            .lock()
            .map_err(|_| "Failed to lock startup setup state".to_string())?;
        guard.mark_complete(&task)?
    };

    if should_reveal {
        log::info!("Startup complete — switching from splashscreen to main window");
        reveal_main_window(&app);
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reveals_only_when_both_backend_and_frontend_complete_once() {
        let mut state = SetupState::default();

        assert!(!state.mark_complete("backend").expect("backend mark"));
        assert!(!state.completed);

        assert!(state.mark_complete("frontend").expect("frontend mark"));
        assert!(state.completed);

        // Subsequent calls must be idempotent and not re-trigger reveal
        assert!(!state.mark_complete("frontend").expect("repeat mark"));
        assert!(!state.force_complete());
    }

    #[test]
    fn rejects_unknown_startup_task() {
        let mut state = SetupState::default();
        assert!(state.mark_complete("invalid").is_err());
    }

    #[test]
    fn force_complete_recovers_from_partial_state_once() {
        let mut state = SetupState::default();
        assert!(!state.mark_complete("backend").expect("backend"));
        assert!(state.force_complete());
        assert!(state.completed);
        assert!(!state.force_complete());
    }
}
