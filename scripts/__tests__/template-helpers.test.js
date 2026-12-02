import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  applyTemplateChanges,
  isValidIdentifier,
  isValidSlug,
  readCurrentTemplateState,
  toCrateLibName,
  toDefaultIdentifier,
  toSlug,
} from '../lib/template-helpers.js'

test('derives valid slugs, crate lib names, and identifiers', () => {
  assert.equal(toSlug('Acme Studio Pro!'), 'acme-studio-pro')
  assert.equal(toSlug('123 Tool'), 'app-123-tool')
  assert.equal(toCrateLibName('acme-studio'), 'acme_studio_lib')
  assert.equal(
    toDefaultIdentifier('Jane Doe', 'acme-studio'),
    'com.janedoe.acme-studio'
  )
  assert.equal(isValidSlug('acme-studio'), true)
  assert.equal(isValidSlug('AcmeStudio'), false)
  assert.equal(isValidIdentifier('com.acme.studio'), true)
  assert.equal(isValidIdentifier('invalid'), false)
})

test('applyTemplateChanges updates all template files in a temp fixture', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tauri-init-test-'))
  try {
    const write = (rel, content) => {
      const full = path.join(tmpRoot, rel)
      fs.mkdirSync(path.dirname(full), { recursive: true })
      fs.writeFileSync(full, content, 'utf8')
    }

    write(
      'package.json',
      JSON.stringify({
        name: 'tauri-app',
        version: '0.1.0',
        author: 'Danny Smith',
      })
    )
    write(
      'src-tauri/Cargo.toml',
      `[package]\nname = "tauri-app"\nversion = "0.1.0"\ndescription = "old"\nauthors = ["you"]\n\n[lib]\nname = "tauri_app_lib"\n`
    )
    write(
      'src-tauri/Cargo.lock',
      `[[package]]\nname = "tauri-app"\nversion = "0.1.0"\n`
    )
    write(
      'src-tauri/tauri.conf.json',
      JSON.stringify({
        productName: 'tauri-app',
        version: '0.1.0',
        identifier: 'com.tauri-app.app',
        app: {
          windows: [{ title: 'tauri-app' }, { title: 'Starting tauri-app' }],
        },
        bundle: {
          publisher: 'Your Name',
          shortDescription: 'old',
          longDescription: 'old',
          copyright: 'old',
        },
        plugins: {
          updater: {
            endpoints: [
              'https://github.com/YOUR_USERNAME/YOUR_REPO/releases/latest/download/latest.json',
            ],
          },
        },
      })
    )
    write(
      'src-tauri/tauri.windows.conf.json',
      JSON.stringify({ app: { windows: [{ title: 'tauri-app' }] } })
    )
    write('src-tauri/src/main.rs', 'fn main() { tauri_app_lib::run(); }\n')
    write('src-tauri/tests/smoke.rs', 'use tauri_app_lib::error::AppError;\n')
    write('index.html', '<title>Tauri + React + Typescript</title>')
    write('public/splashscreen.html', '<div class="title">Tauri Studio</div>')
    write(
      'src/app/app.config.ts',
      "const ACTIVE_PROFILE: ShellProfileId = 'studio'\nexport const APP_SHELL_CONFIG = { appName: 'Tauri Studio' }\n"
    )
    write(
      'locales/en.json',
      JSON.stringify({
        'app.name': 'Tauri Studio',
        'titlebar.default': 'Tauri Studio',
      })
    )
    write(
      'locales/zh.json',
      JSON.stringify({
        'app.name': 'Tauri Studio',
        'titlebar.default': 'Tauri Studio',
      })
    )
    write(
      'README-zh.md',
      '# Tauri React 桌面应用模板\n\ncargo test --bin tauri-app\n'
    )

    const current = readCurrentTemplateState(tmpRoot)
    const { changedFiles } = applyTemplateChanges(tmpRoot, current, {
      displayName: 'Acme Studio',
      slug: 'acme-studio',
      identifier: 'com.acme.studio',
      description: 'Awesome desktop workbench',
      author: 'Acme Inc',
      repo: 'acme/studio',
      email: 'security@acme.dev',
      profile: 'workbench',
      version: '1.0.0',
    })

    assert.ok(changedFiles.includes('package.json'))
    assert.ok(changedFiles.includes('src-tauri/Cargo.toml'))
    assert.ok(changedFiles.includes('src-tauri/tauri.windows.conf.json'))

    const nextCargo = fs.readFileSync(
      path.join(tmpRoot, 'src-tauri/Cargo.toml'),
      'utf8'
    )
    assert.match(nextCargo, /name = "acme-studio"/)
    assert.match(nextCargo, /name = "acme_studio_lib"/)

    const nextMain = fs.readFileSync(
      path.join(tmpRoot, 'src-tauri/src/main.rs'),
      'utf8'
    )
    assert.match(nextMain, /acme_studio_lib::run\(\)/)

    const nextWin = JSON.parse(
      fs.readFileSync(
        path.join(tmpRoot, 'src-tauri/tauri.windows.conf.json'),
        'utf8'
      )
    )
    assert.equal(nextWin.app.windows[0].title, 'Acme Studio')

    const nextReadmeZh = fs.readFileSync(
      path.join(tmpRoot, 'README-zh.md'),
      'utf8'
    )
    assert.match(nextReadmeZh, /^# Acme Studio/)
    assert.match(nextReadmeZh, /cargo test --bin acme-studio/)
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  }
})
