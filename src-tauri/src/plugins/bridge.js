/* global window, document, URLSearchParams */
;(function () {
  if (window.AppPlugin) return
  const params = new URLSearchParams(window.location.search)
  const instanceId = params.get('__instance') || ''
  let seq = 0
  const pending = new Map()
  const eventListeners = new Map()
  const stateListeners = new Map()
  const languageListeners = new Set()
  let currentLanguage = document.documentElement.lang || 'en'

  function stateBucketKey(key, scope) {
    return (scope === 'shared' ? 'shared:' : 'scoped:') + key
  }

  window.addEventListener('message', function (event) {
    const data = event.data
    if (!data || typeof data !== 'object') return
    if (data.__bridgeType === 'theme-sync' && data.vars) {
      const root = document.documentElement
      if (data.theme === 'dark') root.classList.add('dark')
      else root.classList.remove('dark')
      Object.keys(data.vars).forEach(function (k) {
        root.style.setProperty(k, data.vars[k])
      })
      return
    }
    if (data.__bridgeType === 'locale-sync' && data.language) {
      currentLanguage = data.language
      document.documentElement.lang = data.language
      if (data.dir) document.documentElement.dir = data.dir
      languageListeners.forEach(function (fn) {
        try {
          fn(data.language)
        } catch {
          /* ignore listener errors */
        }
      })
      return
    }
    if (data.__bridgeType === 'event-dispatch') {
      const set = eventListeners.get(data.eventName)
      if (set) {
        set.forEach(function (fn) {
          try {
            fn(data.payload)
          } catch {
            /* ignore listener errors */
          }
        })
      }
      return
    }
    if (data.__bridgeType === 'state-dispatch') {
      const set = stateListeners.get(stateBucketKey(data.key, data.scope))
      if (set) {
        set.forEach(function (fn) {
          try {
            fn(data.value)
          } catch {
            /* ignore listener errors */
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

  function call(method, args) {
    return new Promise(function (resolve, reject) {
      const id = 'rpc-' + ++seq
      pending.set(id, { resolve: resolve, reject: reject })
      window.parent.postMessage(
        {
          __bridgeType: 'rpc-request',
          instanceId: instanceId,
          id: id,
          method: method,
          args: args || [],
        },
        '*'
      )
    })
  }

  function addStateListener(key, scope, handler) {
    const bucketKey = stateBucketKey(key, scope)
    let set = stateListeners.get(bucketKey)
    if (!set) {
      set = new Set()
      stateListeners.set(bucketKey, set)
      void call('state.subscribe', [key, scope])
    }
    set.add(handler)
    return function () {
      const cur = stateListeners.get(bucketKey)
      if (cur) cur.delete(handler)
    }
  }

  window.AppPlugin = {
    toast: function (message, type) {
      return call('toast', [message, type || 'info'])
    },
    storage: {
      get: function (key, defaultValue) {
        return call('storage.get', [key]).then(function (val) {
          return val === null || val === undefined
            ? defaultValue === undefined
              ? null
              : defaultValue
            : val
        })
      },
      set: function (key, value) {
        return call('storage.set', [key, value])
      },
      remove: function (key) {
        return call('storage.remove', [key])
      },
    },
    events: {
      emit: function (eventName, payload) {
        return call('events.emit', [eventName, payload])
      },
      on: function (eventName, handler) {
        let set = eventListeners.get(eventName)
        if (!set) {
          set = new Set()
          eventListeners.set(eventName, set)
          void call('events.subscribe', [eventName])
        }
        set.add(handler)
        return function () {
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
      get: function (key, defaultValue) {
        return call('state.get', [key, 'scoped']).then(function (val) {
          return val === undefined ? defaultValue : val
        })
      },
      set: function (key, value) {
        return call('state.set', [key, value, 'scoped'])
      },
      subscribe: function (key, handler) {
        return addStateListener(key, 'scoped', handler)
      },
      sharedGet: function (key, defaultValue) {
        return call('state.get', [key, 'shared']).then(function (val) {
          return val === undefined ? defaultValue : val
        })
      },
      sharedSet: function (key, value) {
        return call('state.set', [key, value, 'shared'])
      },
      sharedSubscribe: function (key, handler) {
        return addStateListener(key, 'shared', handler)
      },
    },
    services: {
      call: function (serviceName, args) {
        return call('services.call', [serviceName, args])
      },
    },
    ui: {
      openLeftSidebar: function () {
        return call('ui.openLeftSidebar', [])
      },
      closeLeftSidebar: function () {
        return call('ui.closeLeftSidebar', [])
      },
      openRightSidebar: function () {
        return call('ui.openRightSidebar', [])
      },
      closeRightSidebar: function () {
        return call('ui.closeRightSidebar', [])
      },
      setFocusMode: function (enabled) {
        return call('ui.setFocusMode', [Boolean(enabled)])
      },
      showContextMenu: function (entries, position) {
        const handlers = new Map()
        const serialized = (Array.isArray(entries) ? entries : []).map(
          function (entry, idx) {
            if (!entry || typeof entry !== 'object')
              return { type: 'separator' }
            if (entry.type === 'separator' || entry.type === 'label') {
              return { type: entry.type, label: entry.label }
            }
            const id = String(entry.id || 'item-' + idx)
            if (typeof entry.onSelect === 'function') {
              handlers.set(id, entry.onSelect)
            }
            return {
              id: id,
              label: entry.label,
              shortcut: entry.shortcut,
              checked: entry.checked,
              disabled: entry.disabled,
              danger: entry.danger,
            }
          }
        )
        return call('ui.showContextMenu', [
          serialized,
          position || { x: 0, y: 0 },
        ]).then(function (selectedId) {
          if (selectedId && handlers.has(selectedId)) {
            handlers.get(selectedId)()
          }
          return selectedId
        })
      },
    },
    commands: {
      list: function () {
        return call('commands.list', [])
      },
      execute: function (commandId) {
        return call('commands.execute', [commandId])
      },
    },
    logger: {
      debug: function (message, meta) {
        return call('logger.log', ['debug', message, meta])
      },
      info: function (message, meta) {
        return call('logger.log', ['info', message, meta])
      },
      warn: function (message, meta) {
        return call('logger.log', ['warn', message, meta])
      },
      error: function (message, meta) {
        return call('logger.log', ['error', message, meta])
      },
    },
    i18n: {
      getLanguage: function () {
        return currentLanguage
      },
      onLanguageChange: function (handler) {
        languageListeners.add(handler)
        return function () {
          languageListeners.delete(handler)
        }
      },
    },
  }
})()
