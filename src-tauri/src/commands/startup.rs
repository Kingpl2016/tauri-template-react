//! Startup coordination commands for splashscreen to main window handoff.

use serde::{Deserialize, Serialize};
use specta::Type;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

/// Minimum duration for the 3-stage Orbit Flux splash ceremony so fast launches
/// feel deliberate rather than flashing abruptly.
pub const MIN_SPLASH_DURATION: Duration = Duration::from_millis(1650);

/// Duration reserved for the splash card's fade-and-scale exit animation.
const SPLASH_READY_BEAT_DURATION: Duration = Duration::from_millis(320);
const SPLASH_EXIT_ANIM_DURATION: Duration = Duration::from_millis(210);

/// Startup phase identifier reported by backend or frontend.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "lowercase")]
pub enum StartupTask {
    Backend,
    Frontend,
}

/// Tracks backend and frontend readiness before revealing the main window.
#[derive(Debug)]
pub struct SetupState {
    pub backend_done: bool,
    pub frontend_done: bool,
    pub completed: bool,
    pub started_at: Instant,
}

impl Default for SetupState {
    fn default() -> Self {
        Self {
            backend_done: false,
            frontend_done: false,
            completed: false,
            started_at: Instant::now(),
        }
    }
}

impl SetupState {
    /// Marks `task` complete.
    /// Returns `true` once when both sides are complete and the handoff should happen.
    pub fn mark_complete(&mut self, task: StartupTask) -> bool {
        match task {
            StartupTask::Backend => self.backend_done = true,
            StartupTask::Frontend => self.frontend_done = true,
        }

        if self.backend_done && self.frontend_done && !self.completed {
            self.completed = true;
            return true;
        }

        false
    }

    /// Computes remaining ceremony wait time relative to `now`.
    pub fn remaining_ceremony_delay(&self, now: Instant) -> Duration {
        let elapsed = now.saturating_duration_since(self.started_at);
        MIN_SPLASH_DURATION.saturating_sub(elapsed)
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

/// Reveals + focuses the main window, triggers its Stage-2 unfold animation, and closes splashscreen.
pub fn reveal_main_window(app: &AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        crate::utils::window_placement::rescue_if_offscreen(app, &main);
        let _ = app.emit_to("main", "app:boot-reveal", ());
        if let Err(err) = main.show() {
            log::warn!("Failed to show main window: {err}");
        }
        if let Err(err) = main.set_focus() {
            log::warn!("Failed to focus main window: {err}");
        }
    }

    if let Some(splash) = app.get_webview_window("splashscreen") {
        if let Err(err) = splash.close() {
            log::warn!("Failed to close splashscreen window: {err}");
        }
    }
}

fn spawn_ceremonial_handoff(app: AppHandle, ceremony_wait: Duration) {
    std::thread::spawn(move || {
        let pre_ready_wait = ceremony_wait.saturating_sub(SPLASH_READY_BEAT_DURATION);
        let ready_hold = ceremony_wait.min(SPLASH_READY_BEAT_DURATION);

        if !pre_ready_wait.is_zero() {
            std::thread::sleep(pre_ready_wait);
        }
        if let Some(splash) = app.get_webview_window("splashscreen") {
            let _ = splash.eval("window.__splashReady && window.__splashReady()");
        }
        if !ready_hold.is_zero() {
            std::thread::sleep(ready_hold);
        }
        if let Some(splash) = app.get_webview_window("splashscreen") {
            let _ = splash.eval("window.__splashClosing && window.__splashClosing()");
        }
        std::thread::sleep(SPLASH_EXIT_ANIM_DURATION);
        reveal_main_window(&app);
    });
}

/// Marks a startup phase (`"backend"` or `"frontend"`) as complete.
/// Once both phases complete, plays out the splash ceremony and reveals the main window.
#[tauri::command]
#[specta::specta]
pub async fn set_complete(
    app: AppHandle,
    state: State<'_, Mutex<SetupState>>,
    task: StartupTask,
) -> Result<(), String> {
    let handoff_wait = {
        let mut guard = state
            .lock()
            .map_err(|_| "Failed to lock startup setup state".to_string())?;
        if guard.mark_complete(task) {
            Some(guard.remaining_ceremony_delay(Instant::now()))
        } else {
            None
        }
    };

    if let Some(wait) = handoff_wait {
        log::info!(
            "Startup phases ready — completing splash ceremony (remaining {}ms)",
            wait.as_millis()
        );
        spawn_ceremonial_handoff(app, wait);
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reveals_only_when_both_backend_and_frontend_complete_once() {
        let mut state = SetupState::default();

        assert!(!state.mark_complete(StartupTask::Backend));
        assert!(!state.completed);

        assert!(state.mark_complete(StartupTask::Frontend));
        assert!(state.completed);

        // Subsequent calls must be idempotent and not re-trigger reveal
        assert!(!state.mark_complete(StartupTask::Frontend));
        assert!(!state.force_complete());
    }

    #[test]
    fn force_complete_recovers_from_partial_state_once() {
        let mut state = SetupState::default();
        assert!(!state.mark_complete(StartupTask::Backend));
        assert!(state.force_complete());
        assert!(state.completed);
        assert!(!state.force_complete());
    }

    #[test]
    fn remaining_ceremony_delay_saturates_cleanly() {
        let start = Instant::now();
        let state = SetupState {
            started_at: start,
            ..SetupState::default()
        };

        let after_400 = state.remaining_ceremony_delay(start + Duration::from_millis(400));
        assert_eq!(after_400, Duration::from_millis(1250));

        let after_2000 = state.remaining_ceremony_delay(start + Duration::from_millis(2000));
        assert_eq!(after_2000, Duration::ZERO);
    }
}
