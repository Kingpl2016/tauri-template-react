import type { PluginApp } from '@app/plugin'
import type { AiConversation, AiModelRef } from '../types'

export const CONFIG_FILE_NAME = 'ai'
export const CONVERSATIONS_STORAGE_KEY = 'conversations'
export const ACTIVE_CONVERSATION_KEY = 'activeConversationId'
export const MAX_CONVERSATIONS = 50

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function createEmptyConversation(modelRef?: AiModelRef): AiConversation {
  const now = Date.now()
  return {
    id: makeId('conv'),
    title: '新对话',
    modelRef,
    createdAt: now,
    updatedAt: now,
    messages: [],
  }
}

export function deriveTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return '新对话'
  return clean.length > 26 ? `${clean.slice(0, 26)}…` : clean
}

let persistTimer: number | null = null

export function scheduleConversationsSave(
  app: PluginApp | null,
  conversations: AiConversation[],
  activeId: string
): void {
  if (!app) return
  if (persistTimer !== null) {
    window.clearTimeout(persistTimer)
  }
  persistTimer = window.setTimeout(() => {
    persistTimer = null
    void app.storage.set(
      CONVERSATIONS_STORAGE_KEY,
      conversations.slice(0, MAX_CONVERSATIONS)
    )
    void app.storage.set(ACTIVE_CONVERSATION_KEY, activeId)
  }, 250)
}
