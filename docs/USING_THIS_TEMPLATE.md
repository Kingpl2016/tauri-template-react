# Using This Template

This document guides initial customization after creating a project from `tauri-template-react`.

## Prerequisites

- **Node.js** (v20+) — [nodejs.org](https://nodejs.org/)
- **Rust** (stable) — [rustup.rs](https://rustup.rs/)
- **Platform dependencies** — [Tauri prerequisites](https://tauri.app/start/prerequisites/)

```bash
git clone <your-repo-url>
cd <your-project>
npm install
npm run tauri dev
```

## Automated Setup (Recommended)

Run the interactive template initializer to update names, identifiers, Rust crate names, platform window titles, i18n, and workflows in one step:

```bash
npm run init
# Or non-interactive:
npm run init -- --name "My Studio" --author "Your Name" --repo "owner/repo" --yes
```

To rename an existing project later without touching git history:

```bash
npm run init -- --rename-only --name "New App Name"
```

## Customization Checklist

| File                            | Fields to Update                                                               |
| ------------------------------- | ------------------------------------------------------------------------------ |
| `package.json`                  | `name`, `description`, `author`                                                |
| `index.html`                    | `<title>` tag                                                                  |
| `src-tauri/tauri.conf.json`     | `productName`, `identifier`, `windows[0].title`, bundle info, updater endpoint |
| `src-tauri/Cargo.toml`          | `name`, `description`, `authors`                                               |
| `.github/workflows/release.yml` | Workflow name, release name                                                    |
| `AGENTS.md`                     | Overview section with your app name/description                                |
| `README.md`                     | Replace template references with your app                                      |
| `docs/SECURITY.md`              | Replace `YOUR_SECURITY_EMAIL` placeholder                                      |
| `docs/CONTRIBUTING.md`          | Replace `YOUR_USERNAME/YOUR_REPO` placeholder                                  |

### Verify Setup

```bash
npm run check:all
npm run tauri dev
```

## Adding Features as Plugins

- **Built-in React feature**: Create `src/plugins/<feature>/index.tsx` exporting `definePlugin(app => ...)`. It is auto-discovered and code-split automatically.
- **External portable plugin**: Place a folder with `manifest.json` + `index.js` (or `index.html`) inside `.app-local/plugins/` (dev) or `<AppRoot>/plugins/` (release).

See [docs/developer/plugin-architecture.md](developer/plugin-architecture.md) for examples and API reference.

## Setting Up GitHub Releases

1. Generate signing keys:
   ```bash
   npx tauri signer generate -w ~/.tauri/myapp.key
   ```
2. Add GitHub Actions secrets: `TAURI_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
3. Put the public key into `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.

See [docs/developer/releases.md](developer/releases.md) for full details.
