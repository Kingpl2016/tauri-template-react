#!/usr/bin/env node

import path from 'path'
import {
  REPO_ROOT,
  readCargoPackageInfo,
  runProcess,
  runOrThrow,
} from './lib/utils.js'

const TAURI_DIR = path.join(REPO_ROOT, 'src-tauri')
const [, , subcommand, ...restArgs] = process.argv

if (!subcommand) {
  console.error(
    'Usage: node scripts/cargo-exec.js <cargo-subcommand|tauri|bindings|test> [args...]'
  )
  process.exit(1)
}

try {
  if (subcommand === 'tauri') {
    runOrThrow('npx', ['tauri', ...restArgs], { cwd: REPO_ROOT })
    process.exit(0)
  }

  const pkg = readCargoPackageInfo()

  if (subcommand === 'bindings') {
    runOrThrow(
      'cargo',
      [
        'test',
        '--bin',
        pkg.name,
        'export_bindings',
        '--',
        '--ignored',
        '--nocapture',
        ...restArgs,
      ],
      { cwd: TAURI_DIR }
    )
    process.exit(0)
  }

  if (subcommand === 'test') {
    const hasTargetFlag = restArgs.some(
      a => a === '--lib' || a === '--bin' || a === '--test' || a === '--tests'
    )

    if (process.platform === 'win32' && !hasTargetFlag) {
      // On Windows, `cargo test --lib` can fail with 0xc0000139 (missing ComCtl32 v6 manifest).
      // Run binary unit tests + integration tests cleanly.
      const binRes = runProcess(
        'cargo',
        ['test', '--bin', pkg.name, ...restArgs],
        {
          cwd: TAURI_DIR,
        }
      )
      if (binRes.status !== 0) {
        process.exit(binRes.status ?? 1)
      }
      const intRes = runProcess('cargo', ['test', '--tests', ...restArgs], {
        cwd: TAURI_DIR,
      })
      process.exit(intRes.status ?? 0)
    }

    const res = runProcess('cargo', ['test', ...restArgs], { cwd: TAURI_DIR })
    process.exit(res.status ?? 0)
  }

  const res = runProcess('cargo', [subcommand, ...restArgs], { cwd: TAURI_DIR })
  process.exit(res.status ?? 0)
} catch (error) {
  console.error(error.message)
  process.exit(error.exitCode ?? 1)
}
