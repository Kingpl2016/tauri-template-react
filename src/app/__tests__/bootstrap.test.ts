import { describe, it, expect, vi, beforeEach } from 'vitest'
import { waitFor } from '@testing-library/react'
import { commands } from '@/core/tauri/tauri-bindings'
import { queryClient } from '@/shared/lib/query-client'
import { ensurePreferences } from '@/core/services/preferences'
import { bootstrapApp } from '../bootstrap'

describe('bootstrapApp', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    queryClient.clear()
  })

  it('deduplicates preferences IPC and signals frontend completion', async () => {
    const cleanup = bootstrapApp()
    const [p1, p2] = await Promise.all([
      ensurePreferences(),
      ensurePreferences(),
    ])

    expect(p1).toEqual(p2)
    expect(commands.loadPreferences).toHaveBeenCalledTimes(1)

    await waitFor(
      () => {
        expect(commands.setComplete).toHaveBeenCalledWith('frontend')
      },
      { timeout: 6000 }
    )

    cleanup()
  })

  it('still signals frontend completion when preferences loading fails', async () => {
    vi.mocked(commands.loadPreferences).mockRejectedValueOnce(
      new Error('disk error')
    )

    const cleanup = bootstrapApp()

    await waitFor(
      () => {
        expect(commands.setComplete).toHaveBeenCalledWith('frontend')
      },
      { timeout: 6000 }
    )

    cleanup()
  })
})
