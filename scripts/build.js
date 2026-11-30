#!/usr/bin/env node

import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import {
  REPO_ROOT,
  createZipArchive,
  parseCliArgs,
  readCargoPackageInfo,
  runOrThrow,
} from './lib/utils.js'

const { flags } = parseCliArgs(process.argv.slice(2))

if (flags.help) {
  console.log(`
Usage: node scripts/build.js [options]

Options:
  --debug                 Build in debug mode (default: release)
  --target <triple>       Rust target triple (e.g. x86_64-pc-windows-msvc)
  --bundles <list>        Comma-separated Tauri bundles (e.g. nsis,msi | dmg,app | appimage)
  --no-bundle             Compile binary without creating installer bundles
  --portable              Assemble portable archive (exe + plugins/ + PORTABLE.txt) into dist-release/
  --with-plugins [dir]    Build external plugins before packaging (default dir: external-plugins)
  --skip-check            Skip pre-build lint/typecheck/clippy checks
  --ci                    Run full npm run check:all before building
  --dry-run               Print resolved steps without executing
  --help                  Show this help message
`)
  process.exit(0)
}

const isDebug = Boolean(flags.debug)
const isCi = Boolean(flags.ci)
const skipCheck = Boolean(flags['skip-check'])
const isPortable = Boolean(flags.portable)
const noBundle = Boolean(flags['no-bundle']) || isPortable
const target = typeof flags.target === 'string' ? flags.target : null
const bundles = typeof flags.bundles === 'string' ? flags.bundles : null
const dryRun = Boolean(flags['dry-run'])
const withPlugins = flags['with-plugins']

function readTauriConf() {
  const confPath = path.join(REPO_ROOT, 'src-tauri', 'tauri.conf.json')
  return JSON.parse(fs.readFileSync(confPath, 'utf8'))
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256')
  hash.update(fs.readFileSync(filePath))
  return hash.digest('hex')
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collectFiles(full, out)
    } else if (entry.isFile()) {
      out.push(full)
    }
  }
  return out
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

function assemblePortableBundle(conf, pkgInfo) {
  const profile = isDebug ? 'debug' : 'release'
  const targetDir = target
    ? path.join(REPO_ROOT, 'src-tauri', 'target', target, profile)
    : path.join(REPO_ROOT, 'src-tauri', 'target', profile)

  const productName = conf.productName || pkgInfo.name
  const version = conf.version || pkgInfo.version
  const distRoot = path.join(REPO_ROOT, 'dist-release')
  const folderName = `${pkgInfo.name}-v${version}-${process.platform}-${process.arch}-portable`
  const stageDir = path.join(distRoot, folderName)

  if (fs.existsSync(stageDir)) {
    fs.rmSync(stageDir, { recursive: true, force: true })
  }
  fs.mkdirSync(stageDir, { recursive: true })

  if (process.platform === 'win32') {
    const exeCandidates = [
      path.join(targetDir, `${productName}.exe`),
      path.join(targetDir, `${pkgInfo.name}.exe`),
    ]
    const exeSrc = exeCandidates.find(p => fs.existsSync(p))
    if (!exeSrc) {
      throw new Error(`Compiled Windows executable not found in ${targetDir}`)
    }
    fs.copyFileSync(exeSrc, path.join(stageDir, path.basename(exeSrc)))
  } else if (process.platform === 'darwin') {
    const appSrc = path.join(targetDir, 'bundle', 'macos', `${productName}.app`)
    const binSrc = path.join(targetDir, pkgInfo.name)
    if (fs.existsSync(appSrc)) {
      copyDirRecursive(appSrc, path.join(stageDir, `${productName}.app`))
    } else if (fs.existsSync(binSrc)) {
      fs.copyFileSync(binSrc, path.join(stageDir, pkgInfo.name))
      fs.chmodSync(path.join(stageDir, pkgInfo.name), 0o755)
    } else {
      throw new Error(`Compiled macOS binary not found in ${targetDir}`)
    }
  } else {
    const binSrc = path.join(targetDir, pkgInfo.name)
    if (!fs.existsSync(binSrc)) {
      throw new Error(`Compiled Linux binary not found in ${targetDir}`)
    }
    fs.copyFileSync(binSrc, path.join(stageDir, pkgInfo.name))
    fs.chmodSync(path.join(stageDir, pkgInfo.name), 0o755)
  }

  // Create standard portable directories
  for (const sub of ['plugins', 'skills', 'config', 'data', 'logs']) {
    fs.mkdirSync(path.join(stageDir, sub), { recursive: true })
  }

  // Copy external plugins built into dist-plugins/ if present
  const builtPluginsDir = path.join(REPO_ROOT, 'dist-plugins')
  if (fs.existsSync(builtPluginsDir)) {
    for (const entry of fs.readdirSync(builtPluginsDir, {
      withFileTypes: true,
    })) {
      if (entry.isDirectory()) {
        copyDirRecursive(
          path.join(builtPluginsDir, entry.name),
          path.join(stageDir, 'plugins', entry.name)
        )
      }
    }
  }

  fs.writeFileSync(
    path.join(stageDir, 'PORTABLE.txt'),
    `${productName} v${version} (Portable Edition)\n\n` +
      `Directory layout:\n` +
      `  plugins/  Drop external plugins (<id>/manifest.json + index.js or index.html)\n` +
      `  skills/   Global Agent Skills (<name>/SKILL.md)\n` +
      `  config/   App & plugin configuration files\n` +
      `  data/     App recovery & plugin KV storage\n` +
      `  logs/     Runtime log files\n`
  )

  const zipPath = path.join(distRoot, `${folderName}.zip`)
  createZipArchive(stageDir, zipPath)
  return { stageDir, zipPath }
}

async function main() {
  const conf = readTauriConf()
  const pkgInfo = readCargoPackageInfo()
  const tauriArgs = ['scripts/cargo-exec.js', 'tauri', 'build']

  if (isDebug) tauriArgs.push('--debug')
  if (target) tauriArgs.push('--target', target)
  if (noBundle) {
    tauriArgs.push('--no-bundle')
  } else if (bundles) {
    tauriArgs.push('--bundles', bundles)
  }

  console.log(
    `\n🔨 Building ${conf.productName || pkgInfo.name} v${conf.version}`
  )
  console.log(`   Mode:     ${isDebug ? 'debug' : 'release'}`)
  console.log(`   Target:   ${target || 'host default'}`)
  console.log(
    `   Bundles:  ${noBundle ? 'none (binary only)' : bundles || 'tauri.conf.json default'}`
  )
  console.log(`   Portable: ${isPortable ? 'yes' : 'no'}\n`)

  if (dryRun) {
    console.log('Dry run commands:')
    if (isCi) console.log('  - npm run check:all')
    else if (!skipCheck) console.log('  - npm run typecheck && npm run lint')
    if (withPlugins) {
      const dirArg =
        typeof withPlugins === 'string' ? ` --dir ${withPlugins}` : ''
      console.log(
        `  - node scripts/build-plugins.js --target dist-plugins${dirArg}`
      )
    }
    console.log(`  - node ${tauriArgs.join(' ')}`)
    if (isPortable) console.log('  - Assemble portable zip in dist-release/')
    return
  }

  if (isCi) {
    console.log('🔍 Running full CI quality gates (npm run check:all)...')
    runOrThrow('npm', ['run', 'check:all'])
  } else if (!skipCheck) {
    console.log('🔍 Running pre-build frontend & Rust checks...')
    runOrThrow('npm', ['run', 'typecheck'])
    runOrThrow('npm', ['run', 'lint'])
    runOrThrow('node', [
      'scripts/cargo-exec.js',
      'clippy',
      '--',
      '-D',
      'warnings',
    ])
  }

  if (withPlugins) {
    console.log('\n🧩 Building external plugins...')
    const pluginArgs = ['scripts/build-plugins.js', '--out', 'dist-plugins']
    if (typeof withPlugins === 'string') {
      pluginArgs.push('--dir', withPlugins)
    }
    runOrThrow('node', pluginArgs)
  }

  console.log('\n📦 Running Tauri build...')
  runOrThrow('node', tauriArgs)

  const artifacts = []
  const profile = isDebug ? 'debug' : 'release'
  const bundleDir = target
    ? path.join(REPO_ROOT, 'src-tauri', 'target', target, profile, 'bundle')
    : path.join(REPO_ROOT, 'src-tauri', 'target', profile, 'bundle')

  if (!noBundle && fs.existsSync(bundleDir)) {
    for (const file of collectFiles(bundleDir)) {
      if (/\.(exe|msi|dmg|appimage|deb|rpm|tar\.gz|sig|zip)$/i.test(file)) {
        artifacts.push(file)
      }
    }
  }

  if (isPortable) {
    console.log('\n🧳 Assembling portable package...')
    const { zipPath } = assemblePortableBundle(conf, pkgInfo)
    artifacts.push(zipPath)
  }

  if (artifacts.length > 0) {
    const distRoot = path.join(REPO_ROOT, 'dist-release')
    fs.mkdirSync(distRoot, { recursive: true })
    const checksumLines = []
    console.log('\n✅ Build artifacts:')
    for (const file of artifacts) {
      const size = formatBytes(fs.statSync(file).size)
      const hash = sha256File(file)
      const rel = path.relative(REPO_ROOT, file)
      console.log(`   - ${rel} (${size})`)
      console.log(`     sha256: ${hash}`)
      checksumLines.push(`${hash}  ${path.basename(file)}`)
    }
    fs.writeFileSync(
      path.join(distRoot, 'checksums.sha256'),
      checksumLines.join('\n') + '\n'
    )
  } else {
    console.log('\n✅ Build complete (binary compiled).')
  }
}

main().catch(err => {
  console.error(`\n❌ Build failed: ${err.message}`)
  process.exit(err.exitCode ?? 1)
})
