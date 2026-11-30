//! Custom `plugin://` URI protocol handler for loading external plugins from disk.
//!
//! Maps `plugin://localhost/<plugin-id>/<asset>` (or `http://plugin.localhost/<plugin-id>/<asset>` on Windows)
//! to `<plugins_dir>/<plugin-id>/<asset>` with path traversal protection, enable-state enforcement,
//! CORS headers for ES module imports, and automatic iframe bridge script injection for HTML entries.

use tauri::http::{header, Request, Response, StatusCode};
use tauri::AppHandle;

use crate::plugins::manifest::resolve_safe_plugin_file;
use crate::plugins::registry::resolve_plugin_dir;
use crate::utils::paths::AppPaths;

const BRIDGE_SCRIPT: &str = include_str!("bridge.js");

/// Handles requests on the `plugin://` custom protocol.
pub fn handle_plugin_protocol(app: &AppHandle, request: Request<Vec<u8>>) -> Response<Vec<u8>> {
    let raw_path = request.uri().path().trim_start_matches('/');

    // Virtual bridge script used by sandboxed iframe plugins
    if raw_path == "__app/bridge.js" {
        return build_response(
            StatusCode::OK,
            "application/javascript; charset=utf-8",
            BRIDGE_SCRIPT.as_bytes().to_vec(),
        );
    }

    let mut segments = raw_path.splitn(2, '/');
    let Some(plugin_id) = segments.next().filter(|s| !s.is_empty()) else {
        return text_error(StatusCode::BAD_REQUEST, "Missing plugin id");
    };
    let asset_rel = segments
        .next()
        .filter(|s| !s.is_empty())
        .unwrap_or("index.js");

    let Ok(paths) = AppPaths::get_or_resolve(app) else {
        return text_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Failed to resolve application paths",
        );
    };

    let Some((plugin_dir, _readonly)) = resolve_plugin_dir(&paths, plugin_id) else {
        return text_error(
            StatusCode::FORBIDDEN,
            "Plugin is not installed or is disabled",
        );
    };

    let target_file = match resolve_safe_plugin_file(&plugin_dir, asset_rel) {
        Ok(file) => file,
        Err(err) => return text_error(StatusCode::NOT_FOUND, &err.to_string()),
    };

    let bytes = match std::fs::read(&target_file) {
        Ok(b) => b,
        Err(err) => {
            return text_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                &format!("Failed to read plugin file: {err}"),
            )
        }
    };

    let mime = guess_mime(&target_file);
    if mime.starts_with("text/html") {
        let html = inject_bridge_script(&String::from_utf8_lossy(&bytes));
        return build_response(StatusCode::OK, &mime, html.into_bytes());
    }

    build_response(StatusCode::OK, &mime, bytes)
}

fn inject_bridge_script(html: &str) -> String {
    const TAG: &str = "<script src=\"/__app/bridge.js\"></script>";
    for marker in ["<head>", "<HEAD>"] {
        if let Some(pos) = html.find(marker) {
            let insert_at = pos + marker.len();
            return format!("{}{TAG}{}", &html[..insert_at], &html[insert_at..]);
        }
    }
    format!("{TAG}{html}")
}

fn guess_mime(path: &std::path::Path) -> String {
    let mime = mime_guess::from_path(path).first_or_octet_stream();
    let essence = mime.essence_str();
    if essence.starts_with("text/")
        || essence == "application/javascript"
        || essence == "application/json"
    {
        format!("{essence}; charset=utf-8")
    } else {
        essence.to_string()
    }
}

fn build_response(status: StatusCode, content_type: &str, body: Vec<u8>) -> Response<Vec<u8>> {
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, content_type)
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::CACHE_CONTROL, "no-store")
        .body(body)
        .unwrap_or_else(|_| Response::new(Vec::new()))
}

fn text_error(status: StatusCode, msg: &str) -> Response<Vec<u8>> {
    build_response(status, "text/plain; charset=utf-8", msg.as_bytes().to_vec())
}
