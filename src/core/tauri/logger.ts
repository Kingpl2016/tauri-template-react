/**
 * Simple logging utility for the frontend
 *
 * In development: logs to browser console
 * In production: can optionally send to Tauri backend for system logging
 */

export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error'

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  trace: 0,
  debug: 1,
  info: 2,
  warn: 3,
  error: 4,
}

interface LogEntry {
  level: LogLevel
  message: string
  timestamp: Date
  context?: Record<string, unknown>
}

class Logger {
  private isDevelopment = import.meta.env.DEV
  private minLevel: LogLevel = import.meta.env.DEV ? 'debug' : 'info'

  setLevel(level: LogLevel): void {
    this.minLevel = level
  }

  getLevel(): LogLevel {
    return this.minLevel
  }

  /**
   * Log a trace message (most verbose)
   */
  trace(message: string, context?: Record<string, unknown>): void {
    this.log('trace', message, context)
  }

  /**
   * Log a debug message (development only)
   */
  debug(message: string, context?: Record<string, unknown>): void {
    this.log('debug', message, context)
  }

  /**
   * Log an info message
   */
  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context)
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context)
  }

  /**
   * Log an error message
   */
  error(message: string, context?: Record<string, unknown>): void {
    this.log('error', message, context)
  }

  private log(
    level: LogLevel,
    message: string,
    context?: Record<string, unknown>
  ): void {
    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date(),
      context,
    }

    // Always log to console in development or when severity meets minLevel
    if (
      this.isDevelopment ||
      LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[this.minLevel]
    ) {
      this.logToConsole(entry)
    }

    // In production, you could optionally send logs to Tauri backend
    // This is commented out to keep it simple, but here's how you might do it:
    /*
    if (!this.isDevelopment && (level === 'warn' || level === 'error')) {
      this.logToBackend(entry)
    }
    */
  }

  private logToConsole(entry: LogEntry): void {
    const timestamp = entry.timestamp.toISOString()
    const prefix = `[${timestamp}] [${entry.level.toUpperCase()}]`

    const args = entry.context
      ? [prefix, entry.message, entry.context]
      : [prefix, entry.message]

    switch (entry.level) {
      case 'trace':
      case 'debug':
        console.debug(...args)
        break
      case 'info':
        console.info(...args)
        break
      case 'warn':
        console.warn(...args)
        break
      case 'error':
        console.error(...args)
        break
    }
  }

  /*
  // Optional: Send logs to Tauri backend for system logging
  private async logToBackend(entry: LogEntry): Promise<void> {
    try {
      await invoke('log_from_frontend', {
        level: entry.level,
        message: entry.message,
        timestamp: entry.timestamp.toISOString(),
        context: entry.context,
      })
    } catch (error) {
      console.warn('Failed to send log to backend:', error)
    }
  }
  */
}

// Export a singleton logger instance
export const logger = new Logger()

// Export individual logging functions for convenience
export const { trace, debug, info, warn, error } = logger
