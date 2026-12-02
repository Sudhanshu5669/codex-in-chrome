# Publishing runbook

How to ship a release. Everything up to "Publish" is automated and verified locally; the publish steps need your accounts.

## What gets published where

| Channel | What users get | Command they run | Needs |
|---|---|---|---|
| **npm** `codex-in-chrome` | The self-contained server bundle, extension, skill, installer | `npx codex-in-chrome install --allow-tools` | npm account |
| **Codex plugin marketplace** (this GitHub repo) | The plugin in `plugins/codex-in-chrome/` | `codex plugin marketplace add Sudhanshu5669/codex-in-chrome`, then install from `/plugins` | Nothing beyond the pushed repo |
| **Chrome Web Store** | The extension, one click | Install from the store | Developer account (one-time fee), review |

A user needs two things: the **extension** (store, or load-unpacked until the listing is live) and the **Codex side** (npm install, or the plugin). `npx codex-in-chrome install` prints the unpacked-extension path so the store is optional while you wait for review.

## 0. Before every release

```bash
npm install                       # root dev tools (esbuild, fflate)
npm --prefix server install       # server deps for the tests
npm run build                     # dist/server.mjs + plugins/codex-in-chrome/
npm test                          # 63 checks against the source server
BUNDLE=1 npm test                 # the same 63 checks against the bundle that ships
npm run test:codex                # real Codex CLI end to end (CODEX_E2E_MODEL=<slug> if your default model is rejected)
```

Bump the version in **all three**: `package.json`, `extension/manifest.json`, `server/package.json`, and the `version:` in `server/index.mjs`. `npm run build` refuses to build if they disagree. Then rebuild so `plugins/codex-in-chrome/` carries the new version, and commit it (Codex installs the committed folder).

## 1. npm

```bash
npm pack                          # inspect the tarball first: tar -tzf codex-in-chrome-*.tgz
npm login
npm publish
```

Publishing needs two-factor authentication on the npm account. The 1.0.0 publish was staged: the registry showed only a `0.0.0-stage` placeholder until it was approved under **Staged Packages** in the npmjs.com account settings. npm recommends `npm stage publish` followed by that approval for later releases (`npm stage` needs npm 11.15.0 and Node 22.14.0 or later).

`prepack` rebuilds the bundle automatically. The package has no runtime dependencies. After publishing (and approving), check from a clean directory:

```bash
npx codex-in-chrome@latest --version
npx codex-in-chrome@latest install --allow-tools
npx codex-in-chrome@latest check
```

Updating later: users re-run `npx codex-in-chrome@latest install --allow-tools`. It replaces the copy in `~/.codex/codex-in-chrome/` and keeps their config block.

## 2. Codex plugin marketplace

Nothing to publish: pushing the repo is enough. Users run:

```bash
codex plugin marketplace add Sudhanshu5669/codex-in-chrome
```

then open `/plugins` in Codex (or the desktop app's Plugins directory) and install **Codex in Chrome**. Notes from testing with Codex 0.164:

- The plugin's server is `node ${PLUGIN_ROOT}/server/index.mjs`, so users still need Node 18+ on their PATH. If you'd rather not require Node, that needs a native binary, which this project doesn't build.
- Per-server settings for a plugin live in the user's `config.toml`: `[plugins."codex-in-chrome@codex-in-chrome".mcp_servers.codex-in-chrome]`, where `default_tools_approval_mode = "approve"` was confirmed to parse. Timeout keys in `mcp.json` itself are ignored, and I could not confirm that overrides under `[plugins...]` apply to timeouts, so for long `pilot_wait` calls and recordings the `npx ... install` route (which sets `tool_timeout_sec = 180`) is the reliable one.
- OpenAI's public plugin directory limits plugins with a local (stdio) MCP server to approved partners. Submitting there (<https://platform.openai.com/plugins>) is a separate process and is not something this repo can complete by itself.
- The IDE extension does not load plugins. IDE users use the npm route.

## 3. Chrome Web Store

1. Create a developer account at the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole) (one-time registration fee; check the current amount there). Turn on 2-step verification.
2. `npm run build:extension` → `dist/codex-in-chrome-extension-<version>.zip`. It strips the dev `key` from the manifest, because the store assigns its own ID.
3. Dashboard → **New item** → upload the zip.
4. Fill the listing from [`docs/store/LISTING.md`](store/LISTING.md): description, single purpose, permission justifications, privacy answers, the privacy-policy URL, screenshots from `docs/store/`, and the reviewer test instructions. Decide on the extension name first (see LISTING.md; "Codex" is OpenAI's trademark).
5. **Submit for review.** The `debugger` and all-sites permissions get extra scrutiny, so review can take longer than usual and may bounce once. Reviewers will ask why the permissions are needed; the justifications in LISTING.md are written for that.
6. If it's rejected, users keep loading the extension unpacked from the folder `npx codex-in-chrome install` prints. Don't hand out the store zip for that: it has no `key`, so Chrome gives it a different ID and the companion refuses it.

### After the store assigns the extension ID (important)

The companion only accepts connections from known extension IDs (so another extension can't drive your browser). The store's ID differs from the pinned load-unpacked ID, so until you register it **the store version will be refused**. Do this before telling anyone to install from the store:

1. Copy the 32-letter ID from the dashboard (or `chrome://extensions` after installing).
2. Add it to `PINNED_EXTENSION_IDS` in `server/index.mjs`:
   ```js
   const PINNED_EXTENSION_IDS = ['akiibfcidjlkfgjggmhaeclgpneejlmk', '<store id>'];
   ```
3. Run the checks in step 0, bump the patch version, publish to npm (step 1), push the repo (step 2).

Users who install the store extension before they have the newer companion can set `CODEX_PILOT_EXTENSION_IDS=<store id>` in the `[mcp_servers.codex-in-chrome.env]` block as a stopgap.

Updating the extension later: bump the version, `npm run build:extension`, upload the new zip to the same item. Chrome auto-updates users after review. Keep the companion and extension protocol compatible across a release or two, since they update independently.

## Housekeeping

- `node scripts/make-icons.mjs` regenerates the PNG icons from `assets/logo.svg`.
- `node scripts/store-screenshots.mjs` regenerates the store screenshots from the real extension.
- `dist/` and `*.tgz` are build output and are git-ignored; `plugins/codex-in-chrome/` is build output that **is** committed on purpose.
