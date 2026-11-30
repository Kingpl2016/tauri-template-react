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

const BRIDGE_SCRIPT: &str = r#"
(function() {
  if (window.AppPlugin) return;
  const params = new URLSearchParams(window.location.search);
  const instanceId = params.get('__instance') || '';
  let seq = 0;
  const pending = new Map();
  const eventListeners = new Map();
  const stateListeners = new Map();
  const languageListeners = new Set();
  let currentLanguage = document.documentElement.lang || 'en';

  function stateBucketKey(key, scope) {
    return (scope === 'shared' ? 'shared:' : 'scoped:') + key;
  }

  window.addEventListener('message', function(event) {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.__bridgeType === 'theme-sync' && data.vars) {
      const root = document.documentElement;
      if (data.theme === 'dark') root.classList.add('dark');
      else root.classList.remove('dark');
      Object.keys(data.vars).forEach(function(k) {
        root.style.setProperty(k, data.vars[k]);
      });
      return;
    }
    if (data.__bridgeType === 'locale-sync' && data.language) {
      currentLanguage = data.language;
      document.documentElement.lang = data.language;
      if (data.dir) document.documentElement.dir = data.dir;
      languageListeners.forEach(function(fn) {
        try { fn(data.language); } catch (_) {}
      });
      return;
    }
    if (data.__bridgeType === 'event-dispatch') {
      const set = eventListeners.get(data.eventName);
      if (set) {
        set.forEach(function(fn) { try { fn(data.payload); } catch (_) {} });
      }
      return;
    }
    if (data.__bridgeType === 'state-dispatch') {
      const set = stateListeners.get(stateBucketKey(data.key, data.scope));
      if (set) {
        set.forEach(function(fn) { try { fn(data.value); } catch (_) {} });
      }
      return;
    }
    if (data.__bridgeType === 'rpc-response' && pending.has(data.id)) {
      const entry = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) entry.reject(new Error(data.error));
      else entry.resolve(data.result);
    }
  });

  function call(method, args) {
    return new Promise(function(resolve, reject) {
      const id = 'rpc-' + (++seq);
      pending.set(id, { resolve: resolve, reject: reject });
      window.parent.postMessage({
        __bridgeType: 'rpc-request',
        instanceId: instanceId,
        id: id,
        method: method,
        args: args || []
      }, '*');
    });
  }

  function addStateListener(key, scope, handler) {
    const bucketKey = stateBucketKey(key, scope);
    let set = stateListeners.get(bucketKey);
    if (!set) {
      set = new Set();
      stateListeners.set(bucketKey, set);
      void call('state.subscribe', [key, scope]);
    }
    set.add(handler);
    return function() {
      const cur = stateListeners.get(bucketKey);
      if (cur) cur.delete(handler);
    };
  }

  window.AppPlugin = {
    toast: function(message, type) {
      return call('toast', [message, type || 'info']);
    },
    storage: {
      get: function(key, defaultValue) {
        return call('storage.get', [key]).then(function(val) {
          return val === null || val === undefined ? (defaultValue === undefined ? null : defaultValue) : val;
        });
      },
      set: function(key, value) {
        return call('storage.set', [key, value]);
      },
      remove: function(key) {
        return call('storage.remove', [key]);
      }
    },
    events: {
      emit: function(eventName, payload) {
        return call('events.emit', [eventName, payload]);
      },
      on: function(eventName, handler) {
        let set = eventListeners.get(eventName);
        if (!set) {
          set = new Set();
          eventListeners.set(eventName, set);
          void call('events.subscribe', [eventName]);
        }
        set.add(handler);
        return function() {
          const cur = eventListeners.get(eventName);
          if (!cur) return;
          cur.delete(handler);
          if (cur.size === 0) {
            eventListeners.delete(eventName);
            void call('events.unsubscribe', [eventName]);
          }
        };
      }
    },
    state: {
      get: function(key, defaultValue) {
        return call('state.get', [key, 'scoped']).then(function(val) {
          return val === undefined ? defaultValue : val;
        });
      },
      set: function(key, value) {
        return call('state.set', [key, value, 'scoped']);
      },
      subscribe: function(key, handler) {
        return addStateListener(key, 'scoped', handler);
      },
      sharedGet: function(key, defaultValue) {
        return call('state.get', [key, 'shared']).then(function(val) {
          return val === undefined ? defaultValue : val;
        });
      },
      sharedSet: function(key, value) {
        return call('state.set', [key, value, 'shared']);
      },
      sharedSubscribe: function(key, handler) {
        return addStateListener(key, 'shared', handler);
      }
    },
    services: {
      call: function(serviceName, args) {
        return call('services.call', [serviceName, args]);
      }
    },
    ui: {
      openLeftSidebar: function() { return call('ui.openLeftSidebar', []); },
      closeLeftSidebar: function() { return call('ui.closeLeftSidebar', []); },
      openRightSidebar: function() { return call('ui.openRightSidebar', []); },
      closeRightSidebar: function() { return call('ui.closeRightSidebar', []); },
      setFocusMode: function(enabled) { return call('ui.setFocusMode', [Boolean(enabled)]); }
    },
    commands: {
      execute: function(commandId) {
        return call('commands.execute', [commandId]);
      }
    },
    i18n: {
      getLanguage: function() {
        return currentLanguage;
      },
      onLanguageChange: function(handler) {
        languageListeners.add(handler);
        return function() {
          languageListeners.delete(handler);
        };
      }
    }
  };
})();
"#;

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
    let asset_rel = segments.next().unwrap_or("index.js");
    let asset_rel = if asset_rel.is_empty() {
        "index.js"
    } else {
        asset_rel
    };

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
        Err(err) => return text_error(StatusCode::NOT_FOUND, &err),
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
    let tag = "<script src=\"/__app/bridge.js\"></script>";
    if let Some(pos) = html.find("<head>") {
        let insert_at = pos + "<head>".len();
        format!("{}{tag}{}", &html[..insert_at], &html[insert_at..])
    } else if let Some(pos) = html.find("<HEAD>") {
        let insert_at = pos + "<HEAD>".len();
        format!("{}{tag}{}", &html[..insert_at], &html[insert_at..])
    } else {
        format!("{tag}{html}")
    }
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
