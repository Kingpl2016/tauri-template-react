#!/usr/bin/env node

import fs from 'fs'
import path from 'path'
import readline from 'readline'
import { REPO_ROOT, parseCliArgs, runOrThrow } from './lib/utils.js'
import {
  SHELL_PROFILES,
  applyTemplateChanges,
  isValidIdentifier,
  isValidSlug,
  readCurrentTemplateState,
  toCrateLibName,
  toDefaultIdentifier,
  toSlug,
} from './lib/template-helpers.js'

const { flags } = parseCliArgs(process.argv.slice(2))

if (flags.help) {
  console.log(`
Usage: node scripts/init-template.js [options]

Options:
  --name <displayName>     Application display name (e.g. "Acme Studio")
  --slug <kebab-case>      Package & binary slug (default: derived from --name)
  --identifier <reverse>   Tauri bundle identifier (e.g. "com.acme.studio")
  --description <text>     Short application description
  --author <name>          Author / Publisher name
  --repo <owner/repo>      GitHub repository for updater & docs
  --email <email>          Security contact email for docs/SECURITY.md
  --profile <id>           Shell profile: ${SHELL_PROFILES.join(' | ')}
  --app-version <ver>      Set version (e.g. "0.1.0")
  --rename-only            Only update names/identifiers without resetting git/version
  --gen-key                Generate Tauri updater signing keypair
  --reset-git              Re-initialize a clean .git repository
  --dry-run                Preview file changes without writing to disk
  --yes                    Non-interactive mode (accept derived defaults)
  --root <dir>             Target repository root (default: current repo)
  --help                   Show this help message
`)
  process.exit(0)
}

function createPrompt() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  return {
    ask(question, fallback = '') {
      const hint = fallback ? ` (${fallback})` : ''
      return new Promise(resolve => {
        rl.question(`${question}${hint}: `, answer => {
          const trimmed = answer.trim()
          resolve(trimmed || fallback)
        })
      })
    },
    close() {
      rl.close()
    },
  }
}

async function collectConfig(current) {
  const nonInteractive = Boolean(flags.yes)
  const renameOnly = Boolean(flags['rename-only'])

  if (nonInteractive) {
    const displayName =
      typeof flags.name === 'string' ? flags.name : current.displayName
    const slug =
      typeof flags.slug === 'string'
        ? flags.slug
        : flags.name
          ? toSlug(displayName)
          : current.slug
    const author =
      typeof flags.author === 'string' ? flags.author : current.author
    const identifier =
      typeof flags.identifier === 'string'
        ? flags.identifier
        : flags.slug || flags.name
          ? toDefaultIdentifier(author, slug)
          : current.identifier

    return {
      displayName,
      slug,
      identifier,
      description:
        typeof flags.description === 'string'
          ? flags.description
          : current.description,
      author,
      repo: typeof flags.repo === 'string' ? flags.repo : current.repo,
      email: typeof flags.email === 'string' ? flags.email : '',
      profile:
        typeof flags.profile === 'string' ? flags.profile : current.profile,
      version:
        typeof flags['app-version'] === 'string'
          ? flags['app-version']
          : renameOnly
            ? ''
            : current.version,
      genKey: Boolean(flags['gen-key']),
      resetGit: !renameOnly && Boolean(flags['reset-git']),
    }
  }

  const prompt = createPrompt()
  try {
    console.log('\n🛠️  Tauri Template Initializer\n')

    const displayName = await prompt.ask(
      '1. App Display Name (窗口与菜单标题)',
      typeof flags.name === 'string' ? flags.name : current.displayName
    )
    const defaultSlug =
      typeof flags.slug === 'string'
        ? flags.slug
        : displayName !== current.displayName
          ? toSlug(displayName)
          : current.slug
    const slug = await prompt.ask(
      '2. App Slug (kebab-case, 用于包名/Crate/可执行文件)',
      defaultSlug
    )
    const author = await prompt.ask(
      '3. Author / Publisher',
      typeof flags.author === 'string' ? flags.author : current.author
    )
    const defaultId =
      typeof flags.identifier === 'string'
        ? flags.identifier
        : slug !== current.slug
          ? toDefaultIdentifier(author, slug)
          : current.identifier
    const identifier = await prompt.ask('4. Bundle Identifier', defaultId)
    const description = await prompt.ask(
      '5. Short Description',
      typeof flags.description === 'string'
        ? flags.description
        : current.description
    )
    const profile = await prompt.ask(
      `6. Default Shell Profile [${SHELL_PROFILES.join('/')}]`,
      typeof flags.profile === 'string' ? flags.profile : current.profile
    )
    const repo = await prompt.ask(
      '7. GitHub Repo (owner/repo, optional)',
      typeof flags.repo === 'string' ? flags.repo : current.repo
    )
    const email = await prompt.ask(
      '8. Security Email (optional)',
      typeof flags.email === 'string' ? flags.email : ''
    )

    let resetGit = false
    if (!renameOnly) {
      const gitAns = await prompt.ask(
        '9. Re-initialize clean git history? (y/N)',
        flags['reset-git'] ? 'y' : 'N'
      )
      resetGit = /^y(es)?$/i.test(gitAns)
    }

    return {
      displayName,
      slug,
      identifier,
      description,
      author,
      repo,
      email,
      profile,
      version:
        typeof flags['app-version'] === 'string' ? flags['app-version'] : '',
      genKey: Boolean(flags['gen-key']),
      resetGit,
    }
  } finally {
    prompt.close()
  }
}

async function main() {
  const rootDir =
    typeof flags.root === 'string' ? path.resolve(flags.root) : REPO_ROOT
  const dryRun = Boolean(flags['dry-run'])
  const current = readCurrentTemplateState(rootDir)
  const next = await collectConfig(current)

  if (!next.displayName.trim()) {
    throw new Error('Display Name cannot be empty.')
  }
  if (!isValidSlug(next.slug)) {
    throw new Error(
      `Invalid slug "${next.slug}". Must match ^[a-z][a-z0-9-]{1,62}$`
    )
  }
  if (!isValidIdentifier(next.identifier)) {
    throw new Error(
      `Invalid bundle identifier "${next.identifier}". Example: com.acme.myapp`
    )
  }
  if (next.profile && !SHELL_PROFILES.includes(next.profile)) {
    throw new Error(
      `Invalid shell profile "${next.profile}". Choose one of: ${SHELL_PROFILES.join(', ')}`
    )
  }

  console.log('\n📋 Planned configuration:')
  console.log(`   Display Name: ${current.displayName} → ${next.displayName}`)
  console.log(`   Slug:         ${current.slug} → ${next.slug}`)
  console.log(
    `   Rust Lib:     ${current.libName} → ${toCrateLibName(next.slug)}`
  )
  console.log(`   Identifier:   ${current.identifier} → ${next.identifier}`)
  console.log(`   Profile:      ${next.profile}`)
  if (next.repo) console.log(`   GitHub Repo:  ${next.repo}`)

  if (next.genKey && !dryRun) {
    const keyDir = path.join(rootDir, '.tauri-keys')
    const keyPath = path.join(keyDir, `${next.slug}.key`)
    fs.mkdirSync(keyDir, { recursive: true })
    console.log(`\n🔐 Generating updater keypair at ${keyPath}...`)
    runOrThrow(
      'npx',
      ['tauri', 'signer', 'generate', '-w', keyPath, '--force'],
      {
        cwd: rootDir,
      }
    )
    const pubPath = `${keyPath}.pub`
    if (fs.existsSync(pubPath)) {
      next.pubkey = fs.readFileSync(pubPath, 'utf8').trim()
      console.log('   ⚠️  Keep private key secret! Never commit .tauri-keys/')
    }
  }

  const { changedFiles } = applyTemplateChanges(rootDir, current, next, {
    dryRun,
  })

  console.log(
    `\n${dryRun ? '🔎 Dry-run' : '✅ Updated'} ${changedFiles.length} file(s):`
  )
  for (const file of changedFiles) {
    console.log(`   - ${file}`)
  }

  if (next.resetGit && !dryRun) {
    const gitDir = path.join(rootDir, '.git')
    if (fs.existsSync(gitDir)) {
      fs.rmSync(gitDir, { recursive: true, force: true })
    }
    runOrThrow('git', ['init'], { cwd: rootDir })
    runOrThrow('git', ['add', '.'], { cwd: rootDir })
    runOrThrow(
      'git',
      ['commit', '-m', `chore: initialize ${next.slug} from template`],
      { cwd: rootDir }
    )
    console.log('✅ Re-initialized clean git repository.')
  }

  console.log('\n🚀 Next steps:')
  console.log('   npm install')
  console.log('   npm run check:all')
  console.log('   npm run tauri:dev\n')
}

main().catch(err => {
  console.error(`\n❌ Template init failed: ${err.message}`)
  process.exit(1)
})
