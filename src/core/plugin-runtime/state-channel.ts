import type {
  Disposer,
  PluginServiceDescriptor,
  PluginServiceOptions,
} from '@/core/plugin-api'

type StateListener = (value: unknown) => void
type ServiceHandler = (args: unknown) => unknown | Promise<unknown>

interface RegisteredServiceEntry {
  pluginId: string
  handler: ServiceHandler
  options?: PluginServiceOptions
}

const stateValues = new Map<string, unknown>()
const stateListeners = new Map<string, Set<StateListener>>()
const globalStateListeners = new Set<(key: string, value: unknown) => void>()

const registeredServices = new Map<string, RegisteredServiceEntry>()

export const pluginStateChannel = {
  get<T = unknown>(key: string, defaultValue?: T): T | undefined {
    if (!stateValues.has(key)) {
      return defaultValue
    }
    return stateValues.get(key) as T
  },

  set<T = unknown>(key: string, value: T): void {
    if (stateValues.has(key) && Object.is(stateValues.get(key), value)) {
      return
    }
    stateValues.set(key, value)
    const listeners = stateListeners.get(key)
    if (listeners) {
      for (const listener of [...listeners]) {
        listener(value)
      }
    }
    for (const listener of [...globalStateListeners]) {
      listener(key, value)
    }
  },

  subscribe<T = unknown>(
    key: string,
    handler: (value: T | undefined) => void,
    options?: { immediate?: boolean }
  ): Disposer {
    let listeners = stateListeners.get(key)
    if (!listeners) {
      listeners = new Set()
      stateListeners.set(key, listeners)
    }
    const wrapped: StateListener = value => handler(value as T | undefined)
    listeners.add(wrapped)

    const shouldFireImmediately = options?.immediate ?? true
    if (shouldFireImmediately && stateValues.has(key)) {
      handler(stateValues.get(key) as T)
    }

    return () => {
      const current = stateListeners.get(key)
      if (!current) return
      current.delete(wrapped)
      if (current.size === 0) {
        stateListeners.delete(key)
      }
    }
  },

  onAnyChange(listener: (key: string, value: unknown) => void): Disposer {
    globalStateListeners.add(listener)
    return () => {
      globalStateListeners.delete(listener)
    }
  },

  clearPrefix(prefix: string): void {
    for (const key of Array.from(stateValues.keys())) {
      if (key.startsWith(prefix)) {
        stateValues.delete(key)
      }
    }
    for (const key of Array.from(stateListeners.keys())) {
      if (key.startsWith(prefix)) {
        stateListeners.delete(key)
      }
    }
  },

  clear(): void {
    stateValues.clear()
    stateListeners.clear()
    globalStateListeners.clear()
  },
}

export const pluginServiceRegistry = {
  provide(
    pluginId: string,
    serviceName: string,
    handler: ServiceHandler,
    options?: PluginServiceOptions
  ): Disposer {
    registeredServices.set(serviceName, { pluginId, handler, options })
    return () => {
      const current = registeredServices.get(serviceName)
      if (current && current.pluginId === pluginId) {
        registeredServices.delete(serviceName)
      }
    }
  },

  async call<TArgs = unknown, TResult = unknown>(
    serviceName: string,
    args?: TArgs
  ): Promise<TResult> {
    const entry = registeredServices.get(serviceName)
    if (!entry) {
      throw new Error(`Plugin service "${serviceName}" is not registered`)
    }
    return (await entry.handler(args)) as TResult
  },

  list(): PluginServiceDescriptor[] {
    return Array.from(registeredServices.entries()).map(([name, entry]) => ({
      name,
      pluginId: entry.pluginId,
      description: entry.options?.description,
      inputSchema: entry.options?.inputSchema,
      requiresConfirmation: entry.options?.requiresConfirmation ?? true,
    }))
  },

  clear(): void {
    registeredServices.clear()
  },
}
