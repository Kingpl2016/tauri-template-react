#!/usr/bin/env node

import fs from 'fs'
import path from 'path'
import {
  REPO_ROOT,
  createZipArchive,
  parseCliArgs,
  runOrThrow,
} from './lib/utils.js'

const { flags } = parseCliArgs(process.argv.slice(2))

if (flags.help) {
  console.log(`
Usage: node scripts/build-plugins.js [options]

Options:
  --dir <path>       Source directory containing plugin projects (default: external-plugins)
  --out <path>       Output plugins directory (default: .app-local/plugins)
  --plugin <id>      Build only the specified plugin folder name
  --no-install       Skip automatic npm install when node_modules is missing
  --zip              Also archive each built plugin as <out>/<id>.zip
  --help             Show this help message
`)
  process.exit(0)
}

const sourceRoot = path.resolve(
  REPO_ROOT,
  typeof flags.dir === 'string' ? flags.dir : 'external-plugins'
)
const outRoot = path.resolve(
  REPO_ROOT,
  typeof flags.out === 'string' ? flags.out : '.app-local/plugins'
)
const onlyPlugin = typeof flags.plugin === 'string' ? flags.plugin : null
const skipInstall = Boolean(flags['no-install'])
const createZip = Boolean(flags.zip)

function copyDirClean(src, dest) {
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true, force: true })
  }
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDirClean(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

function validateManifest(manifestPath, baseDir) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  if (!manifest.id || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(manifest.id)) {
    throw new Error(`Invalid manifest.id in ${manifestPath}`)
  }
  if (!manifest.name || !manifest.version) {
    throw new Error(
      `manifest.name and manifest.version are required in ${manifestPath}`
    )
  }
  const entryRel = String(manifest.entry || 'index.js').replace(/^\.\//, '')
  const entryAbs = path.resolve(baseDir, entryRel)
  if (!entryAbs.startsWith(baseDir) || !fs.existsSync(entryAbs)) {
    throw new Error(
      `Entry "${entryRel}" not found inside ${baseDir} for plugin "${manifest.id}"`
    )
  }
  return manifest
}

function buildOnePlugin(pluginSrcDir) {
  const pkgPath = path.join(pluginSrcDir, 'package.json')
  const hasPkg = fs.existsSync(pkgPath)

  if (hasPkg) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
    const nodeModulesDir = path.join(pluginSrcDir, 'node_modules')
    if (!skipInstall && !fs.existsSync(nodeModulesDir)) {
      console.log(
        `📦 Installing dependencies for ${path.basename(pluginSrcDir)}...`
      )
      runOrThrow('npm', ['install'], { cwd: pluginSrcDir })
    }
    if (pkg.scripts?.build) {
      console.log(`🔨 Building ${path.basename(pluginSrcDir)}...`)
      runOrThrow('npm', ['run', 'build'], { cwd: pluginSrcDir })
    }
  }

  const distDir = path.join(pluginSrcDir, 'dist')
  const artifactRoot = hasPkg && fs.existsSync(distDir) ? distDir : pluginSrcDir

  const manifestInArtifact = path.join(artifactRoot, 'manifest.json')
  const manifestInSource = path.join(pluginSrcDir, 'manifest.json')
  if (!fs.existsSync(manifestInArtifact) && fs.existsSync(manifestInSource)) {
    fs.copyFileSync(manifestInSource, manifestInArtifact)
  }
  if (!fs.existsSync(manifestInArtifact)) {
    throw new Error(`Missing manifest.json in ${pluginSrcDir}`)
  }

  const manifest = validateManifest(manifestInArtifact, artifactRoot)
  const destDir = path.join(outRoot, manifest.id)
  copyDirClean(artifactRoot, destDir)

  // Copy optional skills/ directory from source if not already inside dist/
  const srcSkills = path.join(pluginSrcDir, 'skills')
  const destSkills = path.join(destDir, 'skills')
  if (fs.existsSync(srcSkills) && !fs.existsSync(destSkills)) {
    copyDirClean(srcSkills, destSkills)
  }

  if (createZip) {
    createZipArchive(destDir, path.join(outRoot, `${manifest.id}.zip`))
  }

  console.log(
    `✅ Built plugin "${manifest.id}@${manifest.version}" → ${path.relative(REPO_ROOT, destDir)}`
  )
  return manifest
}

function main() {
  if (!fs.existsSync(sourceRoot)) {
    console.log(
      `ℹ️  No external plugin source directory found at ${path.relative(REPO_ROOT, sourceRoot)}. Nothing to build.`
    )
    return
  }

  const entries = fs
    .readdirSync(sourceRoot, { withFileTypes: true })
    .filter(e => e.isDirectory() && !e.name.startsWith('.'))
    .filter(e => !onlyPlugin || e.name === onlyPlugin)

  if (entries.length === 0) {
    console.log(
      onlyPlugin
        ? `⚠️  Plugin "${onlyPlugin}" not found under ${path.relative(REPO_ROOT, sourceRoot)}`
        : `ℹ️  No plugin folders found under ${path.relative(REPO_ROOT, sourceRoot)}`
    )
    return
  }

  fs.mkdirSync(outRoot, { recursive: true })
  let builtCount = 0
  for (const entry of entries) {
    const dir = path.join(sourceRoot, entry.name)
    if (
      !fs.existsSync(path.join(dir, 'manifest.json')) &&
      !fs.existsSync(path.join(dir, 'package.json'))
    ) {
      continue
    }
    buildOnePlugin(dir)
    builtCount += 1
  }

  console.log(
    `\n🎉 Built ${builtCount} external plugin(s) into ${path.relative(REPO_ROOT, outRoot)}.`
  )
}

main()
