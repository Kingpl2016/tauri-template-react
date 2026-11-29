import { logger } from '@/core/tauri/logger'
import {
  commands,
  type JsonValue,
  type RecoveryError,
} from '@/core/tauri/tauri-bindings'

/** Convert RecoveryError to a human-readable message */
function formatRecoveryError(error: RecoveryError): string {
  switch (error.type) {
    case 'FileNotFound':
      return 'File not found'
    case 'ValidationError':
      return `Validation error: ${error.message}`
    case 'DataTooLarge':
      return `Data too large (max ${error.max_bytes} bytes)`
    case 'IoError':
      return `IO error: ${error.message}`
    case 'ParseError':
      return `Parse error: ${error.message}`
  }
}

/**
 * Simple data recovery pattern for saving important data to disk
 *
 * Uses the same approach as preferences - JSON files in the app data directory
 * Files are saved to ~/Library/Application Support/[app]/recovery/
 */

export interface RecoveryOptions {
  /** Suppress error notifications (useful for background saves) */
  silent?: boolean
}

/**
 * Save any JSON-serializable data to a recovery file
 *
 * @param filename Base filename (without extension)
 * @param data Any JSON-serializable data
 * @param options Recovery options
 *
 * @example
 * ```typescript
 * // Save user draft
 * await saveEmergencyData('user-draft', { content: 'Hello world', timestamp: Date.now() })
 *
 * // Save app state before risky operation
 * await saveEmergencyData('app-state', { currentView: 'dashboard', unsavedChanges: true })
 * ```
 */
export async function saveEmergencyData(
  filename: string,
  data: JsonValue,
  options: RecoveryOptions = {}
): Promise<void> {
  logger.debug('Saving emergency data', { filename, dataType: typeof data })

  try {
    await commands.saveEmergencyData(filename, data)
  } catch (error) {
    const message = isRecoveryError(error)
      ? formatRecoveryError(error)
      : String(error)
    logger.error('Failed to save emergency data', { filename, error })
    throw new Error(message)
  }

  if (!options.silent) {
    logger.info('Emergency data saved successfully', { filename })
  }
}

function isRecoveryError(error: unknown): error is RecoveryError {
  return typeof error === 'object' && error !== null && 'type' in error
}

export async function loadEmergencyData<T = unknown>(
  filename: string
): Promise<T | null> {
  logger.debug('Loading emergency data', { filename })

  try {
    const data = await commands.loadEmergencyData(filename)
    logger.info('Emergency data loaded successfully', { filename })
    return data as T
  } catch (error) {
    if (isRecoveryError(error) && error.type === 'FileNotFound') {
      logger.debug('Recovery file not found', { filename })
      return null
    }
    const message = isRecoveryError(error)
      ? formatRecoveryError(error)
      : String(error)
    logger.error('Failed to load emergency data', { filename, error })
    throw new Error(message)
  }
}

export async function cleanupOldFiles(): Promise<number> {
  logger.debug('Starting recovery file cleanup')

  try {
    const removedCount = await commands.cleanupOldRecoveryFiles()
    if (removedCount > 0) {
      logger.info('Cleaned up old recovery files', { removedCount })
    } else {
      logger.debug('No old recovery files to clean up')
    }
    return removedCount
  } catch (error) {
    const message = isRecoveryError(error)
      ? formatRecoveryError(error)
      : String(error)
    logger.error('Failed to cleanup old recovery files', { error })
    throw new Error(message)
  }
}

/**
 * Save app state with timestamp for crash recovery
 * This is typically called by the error boundary
 *
 * @param state Current app state to save
 * @param crashInfo Optional crash information
 *
 * @example
 * ```typescript
 * // Save crash state in error boundary
 * await saveCrashState({
 *   currentPage: '/dashboard',
 *   userInput: formData,
 *   sessionId: 'abc123'
 * }, { error: error.message, stack: error.stack })
 * ```
 */
export async function saveCrashState(
  state: JsonValue,
  crashInfo?: { error?: string; stack?: string; componentStack?: string }
): Promise<void> {
  const timestamp = Date.now()
  const filename = `crash-${timestamp}`

  const crashData: JsonValue = {
    timestamp,
    state,
    crashInfo: crashInfo
      ? {
          error: crashInfo.error ?? null,
          stack: crashInfo.stack ?? null,
          componentStack: crashInfo.componentStack ?? null,
        }
      : null,
    userAgent: navigator.userAgent,
    url: window.location.href,
  }

  try {
    await saveEmergencyData(filename, crashData, { silent: true })
    logger.info('Crash state saved', { filename, timestamp })
  } catch (error) {
    // Don't throw from crash handler - just log
    logger.error('Failed to save crash state', { error })
  }
}
