//! Primary-monitor centering for first launch and multi-monitor off-screen recovery.

use std::path::Path;
use tauri::{AppHandle, PhysicalPosition, PhysicalRect, PhysicalSize, WebviewWindow};

/// Computes the top-left physical position that centers `window_size` inside `work_area`.
pub fn compute_work_area_center(
    work_area: PhysicalRect<i32, u32>,
    window_size: PhysicalSize<u32>,
) -> PhysicalPosition<i32> {
    let dx = (i64::from(work_area.size.width) - i64::from(window_size.width)) / 2;
    let dy = (i64::from(work_area.size.height) - i64::from(window_size.height)) / 2;
    let offset_x = i32::try_from(dx.max(0)).unwrap_or(0);
    let offset_y = i32::try_from(dy.max(0)).unwrap_or(0);
    PhysicalPosition::new(
        work_area.position.x.saturating_add(offset_x),
        work_area.position.y.saturating_add(offset_y),
    )
}

/// Returns `true` when the center point of the window lies within at least one connected monitor.
pub fn is_window_on_any_monitor(
    win_pos: PhysicalPosition<i32>,
    win_size: PhysicalSize<u32>,
    monitors: &[PhysicalRect<i32, u32>],
) -> bool {
    if monitors.is_empty() {
        return true;
    }
    let half_w = i32::try_from(win_size.width / 2).unwrap_or(0);
    let half_h = i32::try_from(win_size.height / 2).unwrap_or(0);
    let center_x = win_pos.x.saturating_add(half_w);
    let center_y = win_pos.y.saturating_add(half_h);

    monitors.iter().any(|rect| {
        let right = rect
            .position
            .x
            .saturating_add(i32::try_from(rect.size.width).unwrap_or(i32::MAX));
        let bottom = rect
            .position
            .y
            .saturating_add(i32::try_from(rect.size.height).unwrap_or(i32::MAX));
        center_x >= rect.position.x
            && center_x < right
            && center_y >= rect.position.y
            && center_y < bottom
    })
}

/// Centers `window` inside the OS primary (default) monitor's usable work area,
/// falling back to `window.center()` when primary monitor metadata is unavailable.
pub fn center_on_primary_monitor(app: &AppHandle, window: &WebviewWindow) {
    if let (Ok(Some(primary)), Ok(win_size)) = (app.primary_monitor(), window.outer_size()) {
        let target = compute_work_area_center(*primary.work_area(), win_size);
        if window.set_position(target).is_ok() {
            return;
        }
    }
    if let Err(err) = window.center() {
        log::warn!("Failed to center window '{}': {err}", window.label());
    }
}

/// Rescues `window` back to the primary monitor center if its restored coordinates
/// fall outside all currently connected monitors (e.g. after unplugging a secondary display).
pub fn rescue_if_offscreen(app: &AppHandle, window: &WebviewWindow) {
    if window.is_maximized().unwrap_or(false) || window.is_fullscreen().unwrap_or(false) {
        return;
    }
    let (Ok(pos), Ok(size), Ok(monitors)) = (
        window.outer_position(),
        window.outer_size(),
        app.available_monitors(),
    ) else {
        return;
    };
    let rects: Vec<PhysicalRect<i32, u32>> = monitors.into_iter().map(|m| *m.work_area()).collect();
    if !is_window_on_any_monitor(pos, size, &rects) {
        log::info!(
            "Window '{}' restored off-screen at ({}, {}); re-centering on primary monitor",
            window.label(),
            pos.x,
            pos.y
        );
        center_on_primary_monitor(app, window);
    }
}

/// Centers the main window on the primary monitor on first launch (recorded via `marker_path`),
/// while preserving `tauri-plugin-window-state` remembered coordinates on subsequent launches.
pub fn ensure_initial_or_valid_main_placement(
    app: &AppHandle,
    window: &WebviewWindow,
    marker_path: Option<&Path>,
) {
    let is_first_launch = marker_path.is_none_or(|path| !path.exists());
    if is_first_launch {
        center_on_primary_monitor(app, window);
        if let Some(path) = marker_path {
            if let Err(err) = std::fs::write(path, b"1") {
                log::warn!("Failed to record initial window placement marker: {err}");
            }
        }
    } else {
        rescue_if_offscreen(app, window);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn centers_window_inside_primary_work_area_with_taskbar_offset() {
        let work_area = PhysicalRect {
            position: PhysicalPosition::new(0, 0),
            size: PhysicalSize::new(1920, 1040),
        };
        let win_size = PhysicalSize::new(1200, 800);
        assert_eq!(
            compute_work_area_center(work_area, win_size),
            PhysicalPosition::new(360, 120)
        );
    }

    #[test]
    fn clamps_oversized_window_to_work_area_origin() {
        let work_area = PhysicalRect {
            position: PhysicalPosition::new(100, 40),
            size: PhysicalSize::new(1000, 700),
        };
        let win_size = PhysicalSize::new(1400, 900);
        assert_eq!(
            compute_work_area_center(work_area, win_size),
            PhysicalPosition::new(100, 40)
        );
    }

    #[test]
    fn detects_visible_and_unplugged_monitor_positions() {
        let monitors = vec![
            PhysicalRect {
                position: PhysicalPosition::new(0, 0),
                size: PhysicalSize::new(1920, 1080),
            },
            PhysicalRect {
                position: PhysicalPosition::new(1920, 0),
                size: PhysicalSize::new(2560, 1440),
            },
        ];
        let size = PhysicalSize::new(1200, 800);

        assert!(is_window_on_any_monitor(
            PhysicalPosition::new(360, 140),
            size,
            &monitors
        ));
        assert!(is_window_on_any_monitor(
            PhysicalPosition::new(2400, 200),
            size,
            &monitors
        ));
        assert!(!is_window_on_any_monitor(
            PhysicalPosition::new(-2200, 100),
            size,
            &monitors
        ));
    }
}
