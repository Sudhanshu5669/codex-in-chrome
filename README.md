<p align="center"><img src="assets/logo.svg" width="72" alt=""></p>

<h1 align="center">Codex in Chrome</h1>

<p align="center">
Let <a href="https://developers.openai.com/codex">OpenAI Codex</a> browse in <b>your own Chrome</b>, in its own tab group, while you keep working.
</p>

---

Codex in Chrome is a Chrome extension plus a small MCP server for Codex (the CLI, the IDE extension and the desktop app all read the same `~/.codex/config.toml`). Codex gets 25 browser tools: open and search, click, type, fill forms, drag, upload, read pages, debug, take screenshots and record video. All of it happens in a green **Codex** tab group inside the Chrome you already use, with your logins.

Agent tabs stay **behind your tabs**. Clicks and keystrokes go into the agent's tab through the Chrome DevTools Protocol, never through your real mouse or keyboard. You can keep using Chrome, or another app, while Codex works, and nothing pops to the front.

It is a port of agy-in-chrome (the same browser engine, built for Antigravity) with Codex-native setup: a `config.toml` MCP entry, a Codex skill, server `instructions`, and Codex tool approvals. Because it uses a different port (`38955`), tab group and attribute names, both can be installed in the same Chrome at once.

## Quick start

New to Codex in Chrome? These four steps are all you need.

### 1. Install what you need

- [Node.js](https://nodejs.org) 18 or newer (the LTS version)
- [Google Chrome](https://www.google.com/chrome/)
- OpenAI Codex. If you don't have it, run this, then run `codex` once and sign in:

  ```bash
  npm i -g @openai/codex
  ```

### 2. Connect it to Codex

In a terminal, run:

```bash
npx codex-in-chrome install --allow-tools
```

At the end it prints the **folder path** of the Chrome extension. Copy it. It is usually:

| System | Extension folder |
|---|---|
| Windows | `C:\Users\<your name>\.codex\codex-in-chrome\extension` |
| macOS | `/Users/<your name>/.codex/codex-in-chrome/extension` |
| Linux | `/home/<your name>/.codex/codex-in-chrome/extension` |

`--allow-tools` means Codex can click and type on websites, including ones you're logged into, without asking each time. Leave it off to approve each step.

### 3. Add the extension to Chrome (manual, one time)

1. Type `chrome://extensions` in the address bar and press Enter.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked**.
4. Paste the folder path into the file window and select that folder. On a Mac, press **Cmd+Shift+G** to paste a path, because `.codex` is hidden.

Keep that folder where it is: Chrome loads the extension from it.

### 4. Try it

Close and reopen Codex, then type:

```text
open example.com in chrome and tell me the heading
```

A green **Codex** tab group appears in Chrome and Codex answers "Example Domain". Your current tab stays in front.

### Good to know

- Codex only works in tabs inside its own **Codex** group.
- Chrome shows a *"started debugging this browser"* bar while it works. That's expected.
- What Codex reads on a page is sent to OpenAI, like anything else you give Codex.
- Videos are saved as `.avi` unless you also install [ffmpeg](https://ffmpeg.org/download.html).
- If something goes wrong, run `npx codex-in-chrome check`. It says what's broken and how to fix it.
- To [update](#updating) or [remove](#uninstalling) it, see below.

## Contents

- [Quick start](#quick-start)
- [Highlights](#highlights)
- [Setup guide](#setup-guide)
- [Using it](#using-it)
- [Tools](#tools)
- [Performance and token cost](#performance-and-token-cost)
- [How it works](#how-it-works)
- [Configuration](#configuration)
- [Troubleshooting](#troubleshooting)
- [Security and privacy](#security-and-privacy)
- [Development and tests](#development-and-tests)
- [Limits](#limits)

## Highlights

- **Your browser, not a second one.** No separate Chromium, no remote-debugging flags, no logging in again. Codex only touches tabs in its own group; your other tabs are never read, navigated or closed.
- **Runs in the background.** Clicking, typing, scrolling, screenshots and recording all work while the agent tab is hidden behind yours.
- **Background screen recording.** `pilot_record_start` / `pilot_record_stop` record only the agent tab, from Chrome's own renderer, to mp4, webm, gif or avi.
- **Screenshots** of the viewport, the full page, one element or a zoomed region. They're saved to a file, so they cost no tokens unless the model asks to see one.
- **Lean on tokens.** Snapshots are one line per element, actions return only what changed, and lookups return a few lines. See [the numbers](#performance-and-token-cost).
- **Handles hard pages:**
  - closed shadow DOM, same-origin and cross-origin iframes (for example card fields)
  - rich editors and React-controlled inputs
  - inner scroll panels, hover menus and right-click menus
  - HTML5 drag and drop, drop zones, downloads
  - `alert` / `confirm` / "Leave site?" dialogs, which are accepted automatically and reported
- **Several Codex sessions, one Chrome.** Each session keeps its own tab and never closes another session's tabs. If the session that owns the connection exits, another one takes over.
- **Stealth mode (human-like interaction).** Natural typing cadence, curved mouse paths with micro-jitter, realistic click dwell times, smooth scrolling, and `navigator.webdriver` masking.
- **Visible cursor.** An animated cursor, highlight and click ripple are drawn in the page, so recordings show what the agent did.

## Setup guide

The detailed version of the quick start, with every install option. Two things get installed, once: the **Codex side** (an MCP server and a skill, registered with Codex) and the **Chrome extension**. It is built for Windows, macOS and Linux; so far it has been tested on Windows.

### 1. Check the requirements

| You need | Check with | Get it |
|---|---|---|
| Node.js 18 or newer | `node -v` | [nodejs.org](https://nodejs.org) (LTS) |
| Google Chrome (or another Chromium browser) | — | [google.com/chrome](https://www.google.com/chrome/) |
| OpenAI Codex (CLI, IDE extension or desktop app) | `codex --version` | `npm i -g @openai/codex` |
| *Optional:* ffmpeg, for mp4/webm/gif recordings | `ffmpeg -version` | Windows: `winget install Gyan.FFmpeg` · macOS: `brew install ffmpeg` · Linux: `sudo apt install ffmpeg` |

Without ffmpeg everything still works, but recordings are saved as `.avi`.

### 2. Install the Codex side

Pick one. **Option A is the recommended one.**

#### Option A: npm (one command, no clone)

```bash
npx codex-in-chrome install --allow-tools
```

This copies a self-contained server (no dependencies to install) to `~/.codex/codex-in-chrome/`, registers it with Codex and links the skill. It works for the CLI, the IDE extension and the desktop app.

#### Option B: Codex plugin marketplace

```bash
codex plugin marketplace add Sudhanshu5669/codex-in-chrome
```

Then open `/plugins` in Codex (or the desktop app's Plugins directory) and install **Codex in Chrome**. This route needs Node on your PATH, doesn't set the longer tool timeout that `pilot_wait` and recordings want, and isn't available in the IDE extension, so Option A is better unless you prefer managing it from the plugin UI.

#### Option C: from a clone (for development)

```bash
git clone https://github.com/Sudhanshu5669/codex-in-chrome.git
cd codex-in-chrome
node scripts/install.mjs --allow-tools
```

Codex runs the server from this folder, so don't move or delete it later (if you do, re-run the installer).

#### What the installer does, and the only things it touches

| Step | Details |
|---|---|
| Server files | Option A copies the bundle, extension and skill to `~/.codex/codex-in-chrome/` (the folder is marked, and only a marked folder is ever removed). Option C runs `npm install` in `server/` and uses the clone in place |
| MCP server | Adds one marked block, `[mcp_servers.codex-in-chrome]`, to `~/.codex/config.toml` (honours `CODEX_HOME`). It uses the absolute path of your `node`, a 30 s startup timeout and a 180 s tool timeout (Codex's default of 60 s is too short for long `pilot_wait` calls and recordings). `config.toml` is backed up once as `config.toml.codex-in-chrome.bak` |
| Skill | Links the `codex-in-chrome` skill into `~/.agents/skills/`, which Codex scans for skills |
| `--allow-tools` | Sets `default_tools_approval_mode = "approve"` on this server only, so Codex doesn't ask before every browser step. Leave the flag out to approve each step. Other servers are unaffected |
| `--agents-md` | Also adds a short, marked rules block to `~/.codex/AGENTS.md`. Optional: the skill and the server's built-in `instructions` already cover the same ground |

The installer refuses to run if `config.toml` already has a `[mcp_servers.codex-in-chrome]` table it didn't write (a duplicate table would make `config.toml` invalid). Run `codex mcp remove codex-in-chrome` first in that case.

### 3. Add the extension to Chrome

The extension isn't in the Chrome Web Store yet, so load it manually (unpacked):

1. Open **`chrome://extensions`** in the Chrome you use every day.
2. Turn on **Developer mode** (switch in the top-right corner).
3. Click **Load unpacked** and select the extension folder that the installer printed (Option A: `~/.codex/codex-in-chrome/extension`; Option C: the `extension` folder of your clone). Option B prints nothing: use `~/.codex/plugins/cache/codex-in-chrome/codex-in-chrome/<version>/extension`. On macOS the folder picker hides `.codex`: press **Cmd+Shift+G** and paste the path.
4. *Optional:* pin it via the puzzle-piece icon so you can see its badge.

Only this extension is allowed to talk to the server: it is identified by its ID, which the manifest pins to `akiibfcidjlkfgjggmhaeclgpneejlmk` for unpacked installs. If you loaded an older unpacked copy of this extension before the ID was pinned, remove it and load the folder again; the server logs a one-line message explaining this when it refuses a connection.

### 4. Restart Codex and check the connection

1. Restart Codex (a new CLI session, reload the IDE window, or restart the desktop app) so it loads the MCP server. `codex mcp list` should show `codex-in-chrome` as `enabled`.
2. Ask it something simple:

   ```text
   > open example.com in chrome and tell me the heading
   ```

3. Check the result:
   - A green **Codex** tab group appears with example.com in it.
   - Your current tab stays in front.
   - The extension badge shows **ON**.
   - Codex answers "Example Domain".

Any time something looks off, run `npx codex-in-chrome check` (or `node scripts/install.mjs --check` from a clone). It checks Node, the Codex CLI, the config entry, the skill link, the bridge and the extension connection, and says what to fix.

The badge shows **…** while Codex isn't running; that's normal. Chrome also shows a bar saying *"Codex in Chrome" started debugging this browser* while agent tabs are open. It comes from Chrome itself and can't be hidden.

### Updating

```bash
npx codex-in-chrome@latest install --allow-tools     # Option A
# or, from a clone:  git pull && node scripts/install.mjs --allow-tools
```

Then restart Codex. Unpacked extensions also need the **reload** icon on their card in `chrome://extensions`; store installs update themselves.

### Uninstalling

```bash
npx codex-in-chrome uninstall                  # or: node scripts/install.mjs --uninstall
codex plugin remove codex-in-chrome@codex-in-chrome   # only if you used Option B
```

This removes the managed block from `config.toml` (and from `AGENTS.md` if you added it), the skill link and the copy in `~/.codex/codex-in-chrome/`. Then remove the extension in `chrome://extensions` and, for Option C, delete the clone.

## Using it

Just ask Codex. For example:

```text
> find the cheapest 1TB NVMe on amazon.in and add it to the cart
> open my GitHub notifications and summarise the unread ones
> fill this form with the details from notes.txt and stop before submitting
> record yourself signing up on localhost:3000 and give me the video
> why is the checkout page on staging throwing an error? check the console and network
```

Codex starts with `pilot_start`, works in the Codex group, and tells you where it saved files:

| Output | Default folder |
|---|---|
| Screenshots | `~/Pictures/codex-in-chrome` |
| Recordings | `~/Videos/codex-in-chrome` |
| Downloads | Your normal Chrome download folder (`pilot_downloads` returns the path) |

To watch Codex work in the foreground instead, ask it to start with `background: false`, or set `CODEX_PILOT_BACKGROUND=0`.

For non-interactive runs (`codex exec`), install with `--allow-tools`. Without pre-approval there's nobody to answer the prompt, so tool calls are declined.

## Tools

| Tool | What it does |
|---|---|
| **Session and tabs** | |
| `pilot_start` | Connect to Chrome and prepare the tab group (`background` defaults to true, `stealth` for human-like interaction) |
| `pilot_tabs` | List agent tabs (yours marked `*`, another Codex session's tabs marked) and running recordings |
| `pilot_open` | Open a URL in the current agent tab, or `newTab: true`. Returns the page snapshot |
| `pilot_search` | Opens the DuckDuckGo, Google or Bing results page directly |
| `pilot_navigate` | A URL, or `back` / `forward` / `reload` |
| `pilot_select_tab` · `pilot_close_tab` · `pilot_close_group` | Tab control. Never closes another session's tabs |
| **Reading the page** | |
| `pilot_snapshot` | Interactive elements as `[uid]` lines with state (checked, expanded, selected…). `query="login button"` returns only the best matches. `frame=f7` lists a cross-origin iframe |
| `pilot_read` | Main article text first (`all` for the whole page), one element (`uid`), or only lines matching `find` |
| `pilot_logs` | Console messages (`onlyErrors`) or network requests (`kind: "network"`), filtered by `pattern` |
| `pilot_eval` | JavaScript with statements and top-level `await` |
| **Acting** | |
| `pilot_click` | By uid, text or selector, or `x,y` from a screenshot. `button` right/middle, `clicks` 2–3, `modifiers`, `hover`. Waits for the new page when the click navigates |
| `pilot_fill` | Text inputs, rich editors (Slack, Notion, Docs), selects by option text, checkboxes and radios. Falls back to real typing when a site rejects scripted values. With no target, types into the focused element |
| `pilot_press` | Keys, combos and sequences: `"ctrl+a Backspace"`, `"ArrowDown"`, `repeat` |
| `pilot_drag` | Sliders, sortable lists, HTML5 drag and drop, canvas |
| `pilot_scroll` | The page, or the panel under an element or point (Gmail, chat panes). `uid` alone scrolls that element into view |
| `pilot_upload` | Files into `<input type=file>`, or dropped onto a drop zone |
| `pilot_wait` | Until text or a selector appears or disappears, instead of fixed sleeps |
| `pilot_downloads` | Recent downloads with saved file paths. `wait: true` waits for the current one to finish |
| `pilot_batch` | Several actions (click, hover, fill, press, scroll, navigate, wait, drag) in one call, with one diff at the end |
| **Emulation and capture** | |
| `pilot_viewport` | Emulate a screen size or a mobile device in the agent tab only. Your window is never resized |
| `pilot_screenshot` | Viewport, `fullPage`, one element (`uid`) or a zoomed `region`. Options: `clean` (no cursor), `png`, `inline` (returns the image plus click coordinates) |
| `pilot_record_start` · `pilot_record_stop` | Background video recording of an agent tab: mp4, webm, gif or avi |

In Codex these appear as `mcp__codex-in-chrome__pilot_*`.

## Performance and token cost

Measured with `node tests/bench.mjs` on Hacker News (`/newest`), with the agent tab in the background and another tab in front, on Windows 11 with Chrome. Times are medians of 3 runs. Tokens are the size of what the tool returns to the model: text/4, plus about w×h/750 for images.

| Step | Time | Tokens returned |
|---|---|---|
| Open a page (returns a 60-element snapshot) | 396 ms | 925 |
| Snapshot, default 60 elements | 18 ms | 925 |
| Snapshot, 200 elements | 31 ms | 3,209 |
| Find an element (`query=`) | 20 ms | 38 |
| Scroll | 77 ms | 7 |
| Screenshot, saved to a file | 98 ms | 26 |
| Screenshot, inline | 176 ms | 860 |
| Click a link that navigates (returns a diff) | 508 ms | 24 |
| Hover | 699 ms | 24 |
| Page text | 13 ms | 1,019 |
| Page text with `find=` | 11 ms | 117 |
| Network log | 6 ms | 152 |
| Eval | 5 ms | 6 |

Tool definitions: 25 tools, about 2.7k tokens, sent on every turn. Your own tab stayed in front for the whole run. Hovering on a background tab is the slowest action, at about 0.7 s, because Chrome only delivers mouse moves with a rendered frame.

### Where the token savings come from

| Where tokens go | What Codex in Chrome does |
|---|---|
| Tool definitions (sent every turn) | Short descriptions, rarely used settings moved to env vars, and the SDK's per-tool `$schema` URL stripped |
| Page snapshots | One short line per element (`[e12] a "Pricing" ->/pricing`), same-site links as paths, labels capped at 60 chars, 60 elements by default. Cross-origin iframes are summarised in one line |
| After each action | **A diff, not a new snapshot.** uids stay stable on a page, so a click returns only changed and new elements, or `(no visible change)` |
| Missed targets | "Not found" errors list the 5 closest controls with uids, so the model can retry without a new snapshot |
| Round trips | `pilot_batch` runs a known sequence (fill → fill → click) in one call |
| Finding and reading | `query=` and `find=` return matching lines only |
| Waiting | `pilot_wait` returns as soon as something appears, so there are no screenshot-and-retry loops |
| Images | Screenshots go to disk; `inline` sends a ≤1024 px JPEG only when the model needs to look; `region` zooms into part of the page |
| Video | Recordings never pass through the model; you get a path and a one-line summary |

## How it works

```
Codex ──stdio (MCP)──► server/index.mjs ──ws://127.0.0.1:38955──► extension/background.js (your Chrome)
                       │  recorder.mjs                              ├─ chrome.tabs / tabGroups → the "Codex" group
                       │  frames → ffmpeg / avi                     ├─ chrome.scripting        → dom.js, overlay.js (snapshots, cursor)
                       ▼                                            ├─ chrome.debugger (CDP)   → input, dialogs, screenshots, screencast
                ~/Videos, ~/Pictures                                └─ chrome.downloads        → saved file paths
```

- **Bridge.** The first Codex session listens on `127.0.0.1:38955` and the extension connects to it. Other Codex sessions send their calls to that one over HTTP. Each call carries a session id, so every session keeps its own current tab.
- **Background tabs.** Chrome normally stops rendering hidden tabs. The extension turns on CDP focus emulation for agent tabs, so they keep running as if focused. Mouse moves, captures and some layout updates still wait for a rendered frame on a hidden tab. For those steps the extension briefly runs a tiny 32 px screencast, which makes Chrome render the tab on demand.
- **Input.** Clicks and keys are trusted CDP input events (`Input.dispatchMouseEvent`, `insertText`, drag interception), so sites treat them like real user input. Your real cursor is never involved.
- **Finding elements.** `dom.js` walks open and closed shadow roots and same-origin iframes, and computes accessible names. Cross-origin iframes are scripted per frame, and their controls get uids like `f7:e3`.
- **Waiting.** After an action, the extension follows the main frame's navigation events (requested, committed, stopped). It waits for the new page only when one is actually loading.
- **Recording.** `Page.startScreencast` streams JPEG frames of the agent tab. The server writes them to disk and encodes them on stop: mp4/webm with ffmpeg, gif with a generated palette, or a built-in Motion-JPEG AVI writer without ffmpeg.
- **Codex integration.** The server sends MCP `instructions` (the core workflow, front-loaded because Codex weighs the first 512 characters most), and the skill in `skills/codex-in-chrome` describes when to use it. Lifecycle: Codex closes the server's stdin when it exits, and the server exits with it so it never holds the bridge port with nobody attached.

## Configuration

Set these in `[mcp_servers.codex-in-chrome.env]` in `~/.codex/config.toml`:

| Variable | Default | |
|---|---|---|
| `CODEX_PILOT_GROUP` / `CODEX_PILOT_COLOR` | `Codex` / `green` | Tab group name and colour |
| `CODEX_PILOT_BACKGROUND` | `1` | `0` brings agent tabs to the front |
| `CODEX_PILOT_STEALTH` | `0` | `1` enables stealth mode (human-like typing cadence, curved mouse movement, realistic click dwell times) |
| `CODEX_PILOT_PORT` | `38955` | Also change `BRIDGE_PORT` in `extension/background.js` |
| `CODEX_PILOT_OUTPUT_DIR` | unset | One folder for screenshots and recordings |
| `CODEX_PILOT_REC_WIDTH` / `CODEX_PILOT_REC_QUALITY` / `CODEX_PILOT_REC_BADGE` | `1280` / `70` / `1` | Recording size, JPEG quality, REC badge |
| `CODEX_PILOT_KEEP_FRAMES` | `0` | Keep raw frames after encoding |
| `CODEX_FFMPEG` | `ffmpeg` on PATH | Path to ffmpeg |
| `CODEX_CHROME_BROWSER_URL` | unset | Optional remote-debugging fallback |

Codex-side settings worth knowing (all under `[mcp_servers.codex-in-chrome]`): `tool_timeout_sec` (installer sets 180), `default_tools_approval_mode` (`approve` with `--allow-tools`), and `enabled = false` to switch the server off without uninstalling.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Badge shows **…** / "extension is not connected" | Start or restart Codex. Click the extension icon to retry right away (it backs off up to 15 s while Codex is closed). Run `npx codex-in-chrome check` |
| Server log says *refused a connection from extension ...* | An older unpacked copy with a different ID is loaded. Remove it in `chrome://extensions` and load the extension folder again (or allow that ID with `CODEX_PILOT_EXTENSION_IDS`) |
| `codex mcp list` doesn't show `codex-in-chrome` | Re-run the installer. If `CODEX_HOME` is set for Codex, it must be set the same way for the installer |
| Codex starts but says the server failed to start | The files moved or Node changed. Re-run the installer (it rewrites the absolute paths) |
| Codex asks permission for every browser step, or declines in `codex exec` | Re-run the installer with `--allow-tools` |
| A tool call times out after 60 s | The config doesn't have the installer's `tool_timeout_sec = 180`. Re-run the installer, or raise it by hand |
| A bar saying *"Codex in Chrome" started debugging this browser* | Chrome shows it whenever an extension uses `chrome.debugger`, and extensions can't hide it. It goes away when the agent tabs close |
| Clicks or typing fail on one tab | DevTools is open on that agent tab. Close DevTools; only one debugger can attach |
| Recording saved as `.avi` | ffmpeg isn't on PATH. Install it or set `CODEX_FFMPEG` |
| Port 38955 is taken by something else | Set `CODEX_PILOT_PORT` and change `BRIDGE_PORT` in `extension/background.js` to match, then reload the extension |
| Nothing happens on `chrome://` pages or the Web Store | Chrome blocks extensions there |

## Security and privacy

- **Everything stays on your machine.** The server listens only on `127.0.0.1`. There is no telemetry and no cloud service.
- **Web pages and other extensions can't use the bridge.** Only this extension's pinned ID may open the WebSocket (`PINNED_EXTENSION_IDS` in `server/index.mjs`; add more with `CODEX_PILOT_EXTENSION_IDS`). HTTP calls that carry a web origin are rejected, and `/rpc` only accepts JSON, so a site can't drive your browser with a cross-site request. The test suite checks this from a real page.
- **Scope.** Codex only acts on tabs in its own group. The extension needs `<all_urls>` and `debugger` to work on any site in those tabs, `tabs`/`tabGroups` to manage the group, and `downloads` to report saved paths.
- **Tool approvals.** `--allow-tools` pre-approves every tool of this one server. With it, Codex can drive any site in the Codex tab group using your logins without asking. Skip the flag if you'd rather approve each step.
- **Not changed for you:** camera, microphone, location and notification permissions. Granting them would apply to your whole browser, not just agent tabs.
- Anything Codex reads goes to the model you run Codex with, so the usual care applies with sensitive pages. The full policy for the extension is in [docs/PRIVACY.md](docs/PRIVACY.md).

## Development and tests

```bash
cd server
npm test               # 66 checks against local test pages (no internet needed)
BUNDLE=1 npm test      # the same checks against dist/server.mjs, the file that ships (npm run build first)
npm run test:codex     # end to end: the real Codex CLI fills and submits a form
npm run bench          # speed and token cost on news.ycombinator.com
REAL=1 npm test        # same suite in your own Chrome (quit Codex first)
```

The tests never touch your Chrome profile, your `~/.codex/config.toml` or a running Codex. They start a throwaway Chrome profile in an off-screen window, load a copy of the extension pointed at test ports (388xx), and talk to the MCP server over stdio exactly as Codex does. Set `CHROME_PATH` if Chrome isn't in a standard location.

`npm run test:codex` injects the server through `codex exec -c mcp_servers...` overrides, so nothing is installed. It uses your Codex login for one short model call. If the model in your `config.toml` isn't available to the CLI, pick one with `CODEX_E2E_MODEL=<slug>` (see `~/.codex/models_cache.json`).

With `REAL=1` the tests use the extension already loaded in your Chrome. They open background tabs in the Codex group, close them again when done, and delete the one test file they download. PowerShell: `$env:REAL=1; npm test`.

The suite covers:

- shadow DOM and same-origin/cross-origin iframes
- selects, checkboxes, controlled inputs and editors
- key combos, hover, right-click and double click
- slider and HTML5 drag, drop-zone upload, downloads
- logs, `wait`, screenshots, viewport, inner scroll panels
- navigation after a click, `batch`
- two Codex sessions sharing a browser, with takeover when one exits
- bridge security checks
- gif recording, and checking that your own tab stayed in front

```
extension/   manifest, background.js (bridge, tabs, CDP), dom.js (deep DOM helpers), overlay.js (cursor)
server/      index.mjs (MCP tools, bridge server), recorder.mjs (frames → video)
rules/       AGENTS.md – rules block the installer can add to ~/.codex/AGENTS.md
skills/      codex-in-chrome/SKILL.md – the browsing skill
dist/        server.mjs – single-file server bundle (git-ignored build output)
bin/         cli.mjs (what `npx codex-in-chrome` runs: server, install, check, uninstall)
scripts/     install.mjs, build.mjs (bundle, plugin, store zip), make-icons.mjs, store-screenshots.mjs
plugins/     codex-in-chrome/ – the Codex plugin (build output, committed on purpose)
.agents/     plugins/marketplace.json – lets `codex plugin marketplace add` find the plugin
docs/        HANDOFF.md (project state), PRIVACY.md, PUBLISHING.md (release runbook), store/ (Chrome Web Store listing + screenshots)
tests/       harness.mjs, suite.mjs, codex-e2e.mjs, bench.mjs
```

## Limits

- Only frames directly inside the page are handled as cross-origin iframes; deeper nesting, and frames inside closed shadow roots, can still be clicked by `x,y` from a screenshot.
- Hover and drag on background tabs take 0.4–0.7 s, because Chrome ties mouse moves to rendered frames.
- One Chrome profile at a time: Codex uses the profile the extension is loaded in.
- Console capture starts the first time `pilot_logs` reads the console on a tab (earlier messages are replayed). It isn't on from the start, because some bot checks detect it.
- Response bodies aren't captured in the network log; use `pilot_eval` with `fetch` when you need data.
- Native date and colour pickers aren't driven. Set the input with `pilot_fill` (for example `2026-12-01`) instead.

## License

[MIT](LICENSE). Derived from agy-in-chrome (© 2026 SinghAbhinav04 and Sudhanshu5669, also MIT); the copyright notice is kept as the license requires.
