import fs from 'fs'
import path from 'path'
import os from 'os'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export const REPO_ROOT = path.resolve(__dirname, '../..')

export function getCargoEnv(baseEnv = process.env) {
  const cargoBin = path.join(os.homedir(), '.cargo', 'bin')
  const env = { ...baseEnv }
  const currentPath = env.PATH || env.Path || ''
  if (fs.existsSync(cargoBin) && !currentPath.includes(cargoBin)) {
    const sep = process.platform === 'win32' ? ';' : ':'
    const nextPath = `${cargoBin}${sep}${currentPath}`
    env.PATH = nextPath
    if (process.platform === 'win32') {
      env.Path = nextPath
    }
  }
  return env
}

export function readCargoPackageInfo(rootDir = REPO_ROOT) {
  const cargoPath = path.join(rootDir, 'src-tauri', 'Cargo.toml')
  const raw = fs.readFileSync(cargoPath, 'utf8')
  const pkgMatch = raw.match(/\[package\][\s\S]*?\nname\s*=\s*"([^"]+)"/)
  const verMatch = raw.match(/\[package\][\s\S]*?\nversion\s*=\s*"([^"]+)"/)
  const libMatch = raw.match(/\[lib\][\s\S]*?\nname\s*=\s*"([^"]+)"/)
  return {
    name: pkgMatch ? pkgMatch[1] : 'tauri-app',
    version: verMatch ? verMatch[1] : '0.1.0',
    libName: libMatch ? libMatch[1] : 'tauri_app_lib',
  }
}

export function runProcess(command, args = [], options = {}) {
  const { cwd = REPO_ROOT, env = getCargoEnv(), silent = false } = options
  const result = spawnSync(command, args, {
    cwd,
    env,
    stdio: silent ? 'pipe' : 'inherit',
    shell: process.platform === 'win32',
    encoding: 'utf8',
  })

  if (result.error) {
    throw result.error
  }
  return result
}

export function runOrThrow(command, args = [], options = {}) {
  const result = runProcess(command, args, options)
  if (result.status !== 0) {
    const cmdStr = [command, ...args].join(' ')
    const err = new Error(
      `Command failed (${result.status}): ${cmdStr}${
        result.stderr ? `\n${result.stderr}` : ''
      }`
    )
    err.exitCode = result.status ?? 1
    throw err
  }
  return result
}

export function parseCliArgs(argv) {
  const positionals = []
  const flags = {}

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (!token.startsWith('--')) {
      positionals.push(token)
      continue
    }
    const stripped = token.slice(2)
    const eqIdx = stripped.indexOf('=')
    if (eqIdx !== -1) {
      const key = stripped.slice(0, eqIdx)
      flags[key] = stripped.slice(eqIdx + 1)
      continue
    }
    const next = argv[i + 1]
    if (next && !next.startsWith('--')) {
      flags[stripped] = next
      i += 1
    } else {
      flags[stripped] = true
    }
  }

  return { positionals, flags }
}

export function createZipArchive(sourceDir, outZipPath) {
  fs.mkdirSync(path.dirname(outZipPath), { recursive: true })
  if (fs.existsSync(outZipPath)) {
    fs.rmSync(outZipPath, { force: true })
  }
  if (process.platform === 'win32') {
    runOrThrow('powershell', [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path '${sourceDir}/*' -DestinationPath '${outZipPath}' -Force`,
    ])
  } else if (process.platform === 'darwin') {
    runOrThrow('ditto', ['-c', '-k', '--keepParent', sourceDir, outZipPath])
  } else {
    runOrThrow('zip', ['-r', outZipPath, '.'], { cwd: sourceDir })
  }
}
