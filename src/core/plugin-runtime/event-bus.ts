import mitt from 'mitt'
import type { Disposer } from '@/core/plugin-api'

const emitter = mitt<Record<string, unknown>>()

export const pluginEventBus = {
  on<T = unknown>(eventName: string, handler: (payload: T) => void): Disposer {
    const wrapped = (payload: unknown) => handler(payload as T)
    emitter.on(eventName, wrapped)
    return () => emitter.off(eventName, wrapped)
  },

  emit(eventName: string, payload?: unknown): void {
    emitter.emit(eventName, payload)
  },

  clear(): void {
    emitter.all.clear()
  },
}
