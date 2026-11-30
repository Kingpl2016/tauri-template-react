import mitt from 'mitt'
import type { Disposer } from '@/core/plugin-api'
import { logger } from '@/core/tauri/logger'

const emitter = mitt<Record<string, unknown>>()

export const pluginEventBus = {
  on<T = unknown>(eventName: string, handler: (payload: T) => void): Disposer {
    const wrapped = (payload: unknown) => {
      try {
        handler(payload as T)
      } catch (error) {
        logger.error(`Plugin event listener failed for "${eventName}"`, {
          error,
        })
      }
    }
    emitter.on(eventName, wrapped)
    return () => emitter.off(eventName, wrapped)
  },

  emit(eventName: string, payload?: unknown): void {
    emitter.emit(eventName, payload)
  },

  onAny(handler: (eventName: string, payload: unknown) => void): Disposer {
    const wrapped = (type: string, payload: unknown) => {
      try {
        handler(type, payload)
      } catch (error) {
        logger.error(`Plugin wildcard event listener failed for "${type}"`, {
          error,
        })
      }
    }
    emitter.on('*', wrapped)
    return () => emitter.off('*', wrapped)
  },

  clear(): void {
    emitter.all.clear()
  },
}
