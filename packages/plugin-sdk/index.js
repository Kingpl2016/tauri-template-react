/**
 * Defines an external ESM plugin entry with setup/dispose lifecycle hooks.
 * Accepts either a setup function or a `{ setup, dispose, permissions, lazy }` object.
 */
export function defineExternalPlugin(definition) {
  if (typeof definition === 'function') {
    return { setup: definition }
  }
  return definition
}

/**
 * Explicit identity wrapper for framework-agnostic DOM mount functions (`({ container, theme }) => disposer`).
 */
export function createMountedView(mountFn) {
  return mountFn
}

/**
 * Retrieves the injected `window.AppPlugin` bridge inside a sandboxed iframe plugin.
 */
export function getAppPluginBridge() {
  if (typeof window === 'undefined' || !window.AppPlugin) {
    throw new Error(
      'window.AppPlugin is unavailable. Ensure this page is running inside the host plugin iframe sandbox.'
    )
  }
  return window.AppPlugin
}

/**
 * Injects or updates a `<style>` element in `document.head` for external ESM plugins.
 * Returns a disposer function that removes the injected stylesheet.
 */
export function injectPluginStyles(styleId, cssText) {
  if (typeof document === 'undefined') return () => {}
  const domId = `plugin-style-${styleId}`
  let styleEl = document.getElementById(domId)
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = domId
    document.head.appendChild(styleEl)
  }
  styleEl.textContent = cssText
  return () => {
    const existing = document.getElementById(domId)
    if (existing) existing.remove()
  }
}

/**
 * Observes `html.dark` class changes on the host/iframe document and invokes `onChange('dark' | 'light')`.
 */
export function observeHostTheme(onChange, immediate = true) {
  if (
    typeof document === 'undefined' ||
    typeof MutationObserver === 'undefined'
  ) {
    return () => {}
  }
  const readTheme = () =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light'

  if (immediate) {
    onChange(readTheme())
  }

  const observer = new MutationObserver(() => {
    onChange(readTheme())
  })
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })

  return () => observer.disconnect()
}

/**
 * Creates a typed RPC + event/state client for `.worker.js` external plugins.
 */
export function createWorkerBridge() {
  let seq = 0
  const pending = new Map()
  const eventListeners = new Map()
  const stateListeners = new Map()

  const bucketKey = (key, scope) =>
    `${scope === 'shared' ? 'shared' : 'scoped'}:${key}`

  globalThis.addEventListener('message', event => {
    const data = event.data
    if (!data || typeof data !== 'object') return

    if (data.__bridgeType === 'event-dispatch') {
      const set = eventListeners.get(data.eventName)
      if (set) {
        set.forEach(fn => {
          try {
            fn(data.payload)
          } catch {
            // ignore listener error
          }
        })
      }
      return
    }

    if (data.__bridgeType === 'state-dispatch') {
      const set = stateListeners.get(bucketKey(data.key, data.scope))
      if (set) {
        set.forEach(fn => {
          try {
            fn(data.value)
          } catch {
            // ignore listener error
          }
        })
      }
      return
    }

    if (data.__bridgeType === 'rpc-response' && pending.has(data.id)) {
      const entry = pending.get(data.id)
      pending.delete(data.id)
      if (data.error) entry.reject(new Error(data.error))
      else entry.resolve(data.result)
    }
  })

  function call(method, args = []) {
    return new Promise((resolve, reject) => {
      const id = `worker-rpc-${++seq}`
      pending.set(id, { resolve, reject })
      globalThis.postMessage({
        __bridgeType: 'rpc-request',
        id,
        method,
        args,
      })
    })
  }

  function addStateListener(key, scope, handler) {
    const bKey = bucketKey(key, scope)
    let set = stateListeners.get(bKey)
    if (!set) {
      set = new Set()
      stateListeners.set(bKey, set)
      void call('state.subscribe', [key, scope])
    }
    set.add(handler)
    return () => {
      const cur = stateListeners.get(bKey)
      if (cur) cur.delete(handler)
    }
  }

  return {
    toast: (message, type = 'info') => call('toast', [message, type]),
    storage: {
      get: (key, defaultValue) =>
        call('storage.get', [key]).then(val =>
          val === null || val === undefined
            ? defaultValue === undefined
              ? null
              : defaultValue
            : val
        ),
      set: (key, value) => call('storage.set', [key, value]),
      remove: key => call('storage.remove', [key]),
    },
    events: {
      emit: (eventName, payload) => call('events.emit', [eventName, payload]),
      on: (eventName, handler) => {
        let set = eventListeners.get(eventName)
        if (!set) {
          set = new Set()
          eventListeners.set(eventName, set)
          void call('events.subscribe', [eventName])
        }
        set.add(handler)
        return () => {
          const cur = eventListeners.get(eventName)
          if (!cur) return
          cur.delete(handler)
          if (cur.size === 0) {
            eventListeners.delete(eventName)
            void call('events.unsubscribe', [eventName])
          }
        }
      },
    },
    state: {
      get: (key, defaultValue) =>
        call('state.get', [key, 'scoped']).then(val =>
          val === undefined ? defaultValue : val
        ),
      set: (key, value) => call('state.set', [key, value, 'scoped']),
      subscribe: (key, handler) => addStateListener(key, 'scoped', handler),
      sharedGet: (key, defaultValue) =>
        call('state.get', [key, 'shared']).then(val =>
          val === undefined ? defaultValue : val
        ),
      sharedSet: (key, value) => call('state.set', [key, value, 'shared']),
      sharedSubscribe: (key, handler) =>
        addStateListener(key, 'shared', handler),
    },
    services: {
      call: (serviceName, args) => call('services.call', [serviceName, args]),
    },
    commands: {
      list: () => call('commands.list', []),
      execute: commandId => call('commands.execute', [commandId]),
    },
    logger: {
      debug: (message, meta) => call('logger.log', ['debug', message, meta]),
      info: (message, meta) => call('logger.log', ['info', message, meta]),
      warn: (message, meta) => call('logger.log', ['warn', message, meta]),
      error: (message, meta) => call('logger.log', ['error', message, meta]),
    },
  }
}
