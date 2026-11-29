export interface ThinkDelta {
  textDelta: string
  reasoningDelta: string
}

export interface ThinkStreamParser {
  push: (chunk: string) => ThinkDelta
  flush: () => ThinkDelta
}

const OPEN_TAG = '<think>'
const CLOSE_TAG = '</think>'

function trailingPartialLength(buffer: string, tag: string): number {
  const maxCheck = Math.min(buffer.length, tag.length - 1)
  for (let len = maxCheck; len > 0; len -= 1) {
    if (buffer.endsWith(tag.slice(0, len))) {
      return len
    }
  }
  return 0
}

/**
 * Splits streaming text chunks containing `<think>...</think>` blocks into separate
 * reasoning and answer streams without breaking across chunk boundaries.
 */
export function createThinkStreamParser(): ThinkStreamParser {
  let buffer = ''
  let insideThink = false

  const drain = (isFlushing: boolean): ThinkDelta => {
    let textDelta = ''
    let reasoningDelta = ''

    while (buffer.length > 0) {
      if (!insideThink) {
        const openIdx = buffer.indexOf(OPEN_TAG)
        if (openIdx !== -1) {
          textDelta += buffer.slice(0, openIdx)
          buffer = buffer.slice(openIdx + OPEN_TAG.length)
          insideThink = true
          continue
        }

        const hold = isFlushing ? 0 : trailingPartialLength(buffer, OPEN_TAG)
        const emitLen = buffer.length - hold
        if (emitLen > 0) {
          textDelta += buffer.slice(0, emitLen)
          buffer = buffer.slice(emitLen)
        }
        break
      }

      const closeIdx = buffer.indexOf(CLOSE_TAG)
      if (closeIdx !== -1) {
        reasoningDelta += buffer.slice(0, closeIdx)
        buffer = buffer.slice(closeIdx + CLOSE_TAG.length)
        insideThink = false
        continue
      }

      const hold = isFlushing ? 0 : trailingPartialLength(buffer, CLOSE_TAG)
      const emitLen = buffer.length - hold
      if (emitLen > 0) {
        reasoningDelta += buffer.slice(0, emitLen)
        buffer = buffer.slice(emitLen)
      }
      break
    }

    return { textDelta, reasoningDelta }
  }

  return {
    push: chunk => {
      if (!chunk) return { textDelta: '', reasoningDelta: '' }
      buffer += chunk
      return drain(false)
    },
    flush: () => drain(true),
  }
}
