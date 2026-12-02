# Maintainer handoff

State of the project as of 2026-12-02 (version 1.0.1). Read this first; [PUBLISHING.md](PUBLISHING.md) is the release runbook.

## What this is

A Chrome extension plus an MCP server that lets OpenAI Codex work in the user's own Chrome, in a "Codex" tab group. It is a port of agy-in-chrome (same engine, Antigravity-specific setup replaced with Codex setup). Both can be installed in one Chrome: different port (38955 vs 38945), tab group, DOM attribute names and extension ID.

```
Codex --stdio MCP--> server/index.mjs --ws 127.0.0.1:38955--> extension/background.js --CDP--> agent tabs
```

## Status

| Area | State |
|---|---|
| Source server + extension | Done. 66/66 checks pass (`npm test`) |
| Shipped bundle `dist/server.mjs` | Done. 66/66 pass (`BUNDLE=1 npm test`) |
| Real Codex CLI end to end | Passes (`npm run test:codex`, 7/7), against both source and bundle |
| npm package (`npx codex-in-chrome ...`) | **Published**: 1.0.0 on 2026-12-02. 1.0.1 fixes date and time inputs; `npm view codex-in-chrome version` shows what is live. For 1.0.0, a clean install from the registry passes `check` and the installed server lists 25 tools (Windows only). The maintainer confirmed "open example.com" works from real Codex in their own Chrome |
| Codex plugin (`plugins/codex-in-chrome/`) | Installs from the public GitHub repo via `codex plugin marketplace add` + `codex plugin add`. The plugin's server starts from Codex's cache with 25 tools. **Not driven by a model** (no login in the scratch Codex home) |
| Chrome Web Store | Assets ready (`docs/store/`). **Not submitted**: developer account pending. Users load the extension unpacked until then |

## Open items, in order

1. **Web Store**: get the developer account, decide the name (trademark risk, see `docs/store/LISTING.md`), upload, **register the store-assigned ID** in `PINNED_EXTENSION_IDS` (`server/index.mjs`) and release a new version. Until that is done a store install is refused by the server.
2. **Unverified, worth checking when convenient:**
   - Install and load-unpacked on macOS and Linux.
   - Whether Codex honours `tool_timeout_sec` overrides for plugin-bundled servers (`mcp.json` ignores it; `[plugins."codex-in-chrome@codex-in-chrome".mcp_servers.codex-in-chrome]` in `config.toml` parsed for approval mode but timeouts were not echoed).
   - Whether the store accepts a review of an extension with `debugger` + all-sites + a JS-eval debugging feature. No data either way yet.

## Decisions worth knowing

- **Extension ID pin.** `extension/manifest.json` has a `key` that fixes the unpacked ID to `akiibfcidjlkfgjggmhaeclgpneejlmk`. The private key was discarded on purpose (not needed; the store assigns its own ID and the store zip strips `key`). The server enforces the allowlist on both the WebSocket and HTTP paths.
- **Install target is a stable copy.** The npm installer copies the bundle to `~/.codex/codex-in-chrome/` instead of registering an `npx` command, so Codex doesn't depend on the npx cache or the network at startup. Only a folder containing `.managed-by-codex-in-chrome` is ever deleted by `uninstall`.
- **config.toml is edited by a marked block**, never parsed or rewritten. The installer refuses to run next to a hand-written `[mcp_servers.codex-in-chrome]` table (a duplicate table breaks Codex's config).
- **Bundle has no runtime dependencies.** `puppeteer-core` is deliberately external; it only backs an optional separate-browser fallback and fails with an explanatory message if absent.
- **Tests use a throwaway Chrome profile** and never touch `~/.codex/config.toml`: the end-to-end test injects the server with `codex exec -c ...` overrides.
- **Removed the unused `storage` permission.** Don't re-add permissions the code doesn't call; the store rejects those.

## Release hygiene (things that will bite)

- **The version lives in four places:** `package.json`, `extension/manifest.json`, `server/package.json` and `version:` in `server/index.mjs`. `npm run build` fails if they disagree.
- **`plugins/codex-in-chrome/` is build output but is committed on purpose.** After any change to the server, skill or extension, run `npm run build` and commit the result, or plugin users get stale code. `dist/` is git-ignored.
- **Run both suites before a release:** `npm test` and `BUNDLE=1 npm test`. A bundling problem only shows in the second.
- **Windows shell quoting:** when scripting `codex` from Node, spawn `node .../@openai/codex/bin/codex.js` directly (see `tests/codex-e2e.mjs`); going through `codex.cmd` with a shell splits arguments that contain spaces.

## Environment notes

- Codex CLI 0.164.0. The maintainer's `~/.codex/config.toml` sets `model = "gpt-6.2-sol"`, which the CLI rejects for a ChatGPT login. The e2e test accepts `CODEX_E2E_MODEL=<slug>`; `gpt-6.1-terra` worked. Slugs: `~/.codex/models_cache.json`.
- Codex's docs live at `learn.chatgpt.com` (the `developers.openai.com` MCP/skills pages redirect there). Plugin docs: `developers.openai.com/plugins/build/plugins`.
- Skills load from `~/.agents/skills` (symlinks are followed); `~/.codex/skills` is not documented any more.
- ffmpeg is optional; without it recordings fall back to `.avi`.

## Where things are

```
extension/   manifest (pinned key, icons), background.js, dom.js, overlay.js
server/      index.mjs (tools, bridge, ID allowlist), recorder.mjs
bin/cli.mjs  what `npx codex-in-chrome` runs (server, install, check, uninstall)
scripts/     install.mjs, build.mjs, make-icons.mjs, store-screenshots.mjs
plugins/     committed Codex plugin (generated)
.agents/     plugins/marketplace.json
docs/        PRIVACY.md, PUBLISHING.md, HANDOFF.md, store/ (listing + screenshots)
tests/       harness.mjs, suite.mjs, codex-e2e.mjs, bench.mjs
```

## Credit

`LICENSE` names SinghAbhinav04 and Sudhanshu5669. The code is derived from agy-in-chrome (MIT); keep the notice.
