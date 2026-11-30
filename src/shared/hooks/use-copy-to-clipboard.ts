import { useEffect, useRef, useState } from 'react'

export function useCopyToClipboard(resetDelayMs = 1400) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const copy = async (text: string): Promise<boolean> => {
    if (!text) return false
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        setCopied(false)
      }, resetDelayMs)
      return true
    } catch {
      return false
    }
  }

  return { copied, copy }
}
