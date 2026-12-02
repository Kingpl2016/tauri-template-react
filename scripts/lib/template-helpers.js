import fs from 'fs'
import path from 'path'

export const SHELL_PROFILES = [
  'studio',
  'design-canvas',
  'workbench',
  'minimal',
]

export function toSlug(displayName) {
  let slug = String(displayName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  if (!slug) return 'my-tauri-app'
  if (/^[0-9]/.test(slug)) {
    slug = `app-${slug}`
  }
  return slug.slice(0, 63)
}

export function toCrateLibName(slug) {
  return `${slug.replace(/-/g, '_')}_lib`
}

export function toDefaultIdentifier(author, slug) {
  const org = String(author || 'example')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
  const safeOrg = /^[a-z]/.test(org) ? org : `org${org || 'example'}`
  return `com.${safeOrg}.${slug}`
}

export function isValidSlug(slug) {
  return /^[a-z][a-z0-9-]{1,62}$/.test(slug)
}

export function isValidIdentifier(identifier) {
  return /^[a-zA-Z][a-zA-Z0-9_-]*(\.[a-zA-Z0-9_-]+)+$/.test(identifier)
}

export function readCurrentTemplateState(rootDir) {
  const pkgPath = path.join(rootDir, 'package.json')
  const cargoPath = path.join(rootDir, 'src-tauri', 'Cargo.toml')
  const tauriConfPath = path.join(rootDir, 'src-tauri', 'tauri.conf.json')
  const appConfigPath = path.join(rootDir, 'src', 'app', 'app.config.ts')

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  const cargoRaw = fs.readFileSync(cargoPath, 'utf8')
  const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'))
  const appConfigRaw = fs.existsSync(appConfigPath)
    ? fs.readFileSync(appConfigPath, 'utf8')
    : ''

  const cargoNameMatch = cargoRaw.match(
    /\[package\][\s\S]*?\nname\s*=\s*"([^"]+)"/
  )
  const cargoLibMatch = cargoRaw.match(/\[lib\][\s\S]*?\nname\s*=\s*"([^"]+)"/)
  const appNameMatch = appConfigRaw.match(/appName:\s*'([^']+)'/)
  const profileMatch = appConfigRaw.match(
    /ACTIVE_PROFILE:\s*ShellProfileId\s*=\s*'([^']+)'/
  )

  const endpoint = tauriConf.plugins?.updater?.endpoints?.[0] || ''
  const repoMatch = endpoint.match(/github\.com\/([^/]+\/[^/]+)\/releases/)
  const detectedRepo =
    repoMatch && repoMatch[1] !== 'YOUR_USERNAME/YOUR_REPO' ? repoMatch[1] : ''

  return {
    slug: cargoNameMatch ? cargoNameMatch[1] : pkg.name || 'tauri-app',
    libName: cargoLibMatch ? cargoLibMatch[1] : 'tauri_app_lib',
    displayName: appNameMatch
      ? appNameMatch[1]
      : tauriConf.app?.windows?.[0]?.title || 'Tauri Studio',
    identifier: tauriConf.identifier || 'com.tauri-app.app',
    version: pkg.version || '0.1.0',
    description:
      pkg.description ||
      tauriConf.bundle?.shortDescription ||
      'A modern desktop application built with Tauri and React.',
    author:
      pkg.author && pkg.author !== 'Danny Smith' ? pkg.author : 'Your Name',
    repo: detectedRepo,
    profile: profileMatch ? profileMatch[1] : 'studio',
  }
}

function readTextIfExists(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null
}

function updateFileText(rootDir, relPath, transform, dryRun, changedFiles) {
  const fullPath = path.join(rootDir, relPath)
  const original = readTextIfExists(fullPath)
  if (original === null) return

  const next = transform(original)
  if (next !== original) {
    changedFiles.push(relPath)
    if (!dryRun) {
      fs.writeFileSync(fullPath, next, 'utf8')
    }
  }
}

function updateJsonFile(rootDir, relPath, mutate, dryRun, changedFiles) {
  updateFileText(
    rootDir,
    relPath,
    raw => {
      const data = JSON.parse(raw)
      mutate(data)
      return JSON.stringify(data, null, 2) + '\n'
    },
    dryRun,
    changedFiles
  )
}

export function applyTemplateChanges(rootDir, current, next, options = {}) {
  const { dryRun = false } = options
  const changedFiles = []
  const year = new Date().getFullYear()
  const newLibName = toCrateLibName(next.slug)

  // 1. package.json & package-lock.json
  updateJsonFile(
    rootDir,
    'package.json',
    pkg => {
      pkg.name = next.slug
      if (next.description) pkg.description = next.description
      if (next.author) {
        pkg.author = next.author
        pkg.copyright = `Copyright © ${year} ${next.author}. All rights reserved.`
      }
      if (next.version) pkg.version = next.version
    },
    dryRun,
    changedFiles
  )

  updateJsonFile(
    rootDir,
    'package-lock.json',
    lock => {
      lock.name = next.slug
      if (next.version) lock.version = next.version
      if (lock.packages && lock.packages['']) {
        lock.packages[''].name = next.slug
        if (next.version) lock.packages[''].version = next.version
      }
    },
    dryRun,
    changedFiles
  )

  // 2. src-tauri/Cargo.toml & Cargo.lock
  updateFileText(
    rootDir,
    'src-tauri/Cargo.toml',
    raw => {
      let out = raw.replace(
        /(\[package\][\s\S]*?\nname\s*=\s*)"[^"]*"/,
        `$1"${next.slug}"`
      )
      if (next.version) {
        out = out.replace(
          /(\[package\][\s\S]*?\nversion\s*=\s*)"[^"]*"/,
          `$1"${next.version}"`
        )
      }
      if (next.description) {
        out = out.replace(
          /(\[package\][\s\S]*?\ndescription\s*=\s*)"[^"]*"/,
          `$1"${next.description.replace(/"/g, '\\"')}"`
        )
      }
      if (next.author) {
        out = out.replace(
          /(\[package\][\s\S]*?\nauthors\s*=\s*)\[[^\]]*\]/,
          `$1["${next.author.replace(/"/g, '\\"')}"]`
        )
      }
      out = out.replace(
        /(\[lib\][\s\S]*?\nname\s*=\s*)"[^"]*"/,
        `$1"${newLibName}"`
      )
      return out
    },
    dryRun,
    changedFiles
  )

  updateFileText(
    rootDir,
    'src-tauri/Cargo.lock',
    raw => raw.replace(`name = "${current.slug}"`, `name = "${next.slug}"`),
    dryRun,
    changedFiles
  )

  // 3. Rust source & test references
  for (const relPath of ['src-tauri/src/main.rs', 'src-tauri/tests/smoke.rs']) {
    updateFileText(
      rootDir,
      relPath,
      raw => raw.replaceAll(`${current.libName}::`, `${newLibName}::`),
      dryRun,
      changedFiles
    )
  }

  for (const relPath of ['src-tauri/src/bindings.rs', 'AGENTS.md']) {
    updateFileText(
      rootDir,
      relPath,
      raw =>
        raw.replaceAll(
          `cargo test --bin ${current.slug}`,
          `cargo test --bin ${next.slug}`
        ),
      dryRun,
      changedFiles
    )
  }

  // 4. Tauri configs (main + platform overrides)
  updateJsonFile(
    rootDir,
    'src-tauri/tauri.conf.json',
    conf => {
      conf.productName = next.slug
      conf.identifier = next.identifier
      if (next.version) conf.version = next.version
      if (conf.app?.windows?.[0]) {
        conf.app.windows[0].title = next.displayName
      }
      if (conf.app?.windows?.[1]) {
        conf.app.windows[1].title = `Starting ${next.displayName}`
      }
      if (conf.bundle) {
        if (next.author) {
          conf.bundle.publisher = next.author
          conf.bundle.copyright = `Copyright © ${year} ${next.author}. All rights reserved.`
        }
        if (next.description) {
          conf.bundle.shortDescription = next.description
          conf.bundle.longDescription = next.description
        }
      }
      if (next.repo && conf.plugins?.updater?.endpoints) {
        conf.plugins.updater.endpoints = [
          `https://github.com/${next.repo}/releases/latest/download/latest.json`,
        ]
      }
      if (next.pubkey && conf.plugins?.updater) {
        conf.plugins.updater.pubkey = next.pubkey
      }
    },
    dryRun,
    changedFiles
  )

  for (const platformConf of [
    'src-tauri/tauri.windows.conf.json',
    'src-tauri/tauri.macos.conf.json',
    'src-tauri/tauri.linux.conf.json',
  ]) {
    updateJsonFile(
      rootDir,
      platformConf,
      conf => {
        if (conf.app?.windows?.[0]) {
          conf.app.windows[0].title = next.displayName
        }
      },
      dryRun,
      changedFiles
    )
  }

  // 5. Frontend branding, HTML, locales & shell profile
  updateFileText(
    rootDir,
    'index.html',
    raw =>
      raw.replace(
        /<title>[^<]*<\/title>/,
        `<title>${next.displayName}</title>`
      ),
    dryRun,
    changedFiles
  )

  updateFileText(
    rootDir,
    'public/splashscreen.html',
    raw =>
      raw.replace(
        /<div class="title">[^<]*<\/div>/,
        `<div class="title">${next.displayName}</div>`
      ),
    dryRun,
    changedFiles
  )

  updateFileText(
    rootDir,
    'src/app/app.config.ts',
    raw => {
      let out = raw.replace(
        /appName:\s*'[^']*'/,
        `appName: '${next.displayName.replace(/'/g, "\\'")}'`
      )
      if (next.profile && SHELL_PROFILES.includes(next.profile)) {
        out = out.replace(
          /(ACTIVE_PROFILE:\s*ShellProfileId\s*=\s*)'[^']*'/,
          `$1'${next.profile}'`
        )
      }
      return out
    },
    dryRun,
    changedFiles
  )

  for (const localeFile of ['locales/en.json', 'locales/zh.json']) {
    updateJsonFile(
      rootDir,
      localeFile,
      json => {
        json['app.name'] = next.displayName
        json['titlebar.default'] = next.displayName
      },
      dryRun,
      changedFiles
    )
  }

  // 6. GitHub workflow, docs, license
  updateFileText(
    rootDir,
    '.github/workflows/release.yml',
    raw => {
      let out = raw.replace(
        /^name:\s*'[^']*'/m,
        `name: 'Release ${next.displayName}'`
      )
      out = out.replaceAll('Tauri Template App', next.displayName)
      if (current.displayName && current.displayName !== 'Tauri Template App') {
        out = out.replaceAll(current.displayName, next.displayName)
      }
      return out
    },
    dryRun,
    changedFiles
  )

  if (next.repo) {
    updateFileText(
      rootDir,
      'docs/CONTRIBUTING.md',
      raw => {
        const oldRepo = current.repo || 'YOUR_USERNAME/YOUR_REPO'
        return raw
          .replaceAll('YOUR_USERNAME/YOUR_REPO', next.repo)
          .replaceAll(oldRepo, next.repo)
          .replaceAll(
            'cd YOUR_REPO',
            `cd ${next.repo.split('/')[1] || next.slug}`
          )
      },
      dryRun,
      changedFiles
    )
  }

  if (next.email) {
    updateFileText(
      rootDir,
      'docs/SECURITY.md',
      raw => raw.replaceAll('YOUR_SECURITY_EMAIL', next.email),
      dryRun,
      changedFiles
    )
  }

  if (next.author) {
    updateFileText(
      rootDir,
      'LICENSE.md',
      raw =>
        raw.replace(
          /Copyright \(c\) \d{4} [^\n]*/,
          `Copyright (c) ${year} ${next.author}`
        ),
      dryRun,
      changedFiles
    )
  }

  updateFileText(
    rootDir,
    'README.md',
    raw => {
      let out = raw.replaceAll(
        `cargo test --bin ${current.slug}`,
        `cargo test --bin ${next.slug}`
      )
      if (out.startsWith('# Tauri React Template\n')) {
        out = out.replace('# Tauri React Template\n', `# ${next.displayName}\n`)
      } else if (
        current.displayName &&
        out.startsWith(`# ${current.displayName}\n`)
      ) {
        out = out.replace(
          `# ${current.displayName}\n`,
          `# ${next.displayName}\n`
        )
      }
      return out
    },
    dryRun,
    changedFiles
  )

  updateFileText(
    rootDir,
    'README-zh.md',
    raw => {
      let out = raw.replaceAll(
        `cargo test --bin ${current.slug}`,
        `cargo test --bin ${next.slug}`
      )
      if (out.startsWith('# Tauri React 桌面应用模板\n')) {
        out = out.replace(
          '# Tauri React 桌面应用模板\n',
          `# ${next.displayName}\n`
        )
      } else if (
        current.displayName &&
        out.startsWith(`# ${current.displayName}\n`)
      ) {
        out = out.replace(
          `# ${current.displayName}\n`,
          `# ${next.displayName}\n`
        )
      }
      return out
    },
    dryRun,
    changedFiles
  )

  return { changedFiles, newLibName }
}
