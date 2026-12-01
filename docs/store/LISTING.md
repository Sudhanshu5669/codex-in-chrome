# Chrome Web Store listing: ready to paste

Everything the developer dashboard asks for. Verify field limits against the dashboard when you submit, because Google changes them.

## Name

The manifest's `name` is what the store shows. Two options:

- **Codex in Chrome** (current). Matches the project, but "Codex" is OpenAI's trademark, and the store's impersonation and branding rules can reject an extension that looks like an official OpenAI product.
- **Browser Bridge for Codex** (safer). Says what it is without sounding official. To use it, change `name` in `extension/manifest.json` (also `action.default_title`) before building the zip.

Recommendation: submit with the safer name; you can still call the project codex-in-chrome everywhere else. Add "Not affiliated with OpenAI" to the description either way (already in the text below).

## Summary (max 132 characters)

```
Lets OpenAI Codex work in your own Chrome, in its own tab group. Needs the free local companion; sends nothing to any server.
```

(125 characters.)

## Description

```
Browser Bridge for Codex lets the OpenAI Codex agent you run on your own computer work inside your own Chrome, with your existing logins, in a dedicated "Codex" tab group.

Ask Codex to search, fill in a form, read a page, upload a file, debug a console error, take screenshots or record a video of a task. It works in background tabs, so you can keep using Chrome (or another app) while it works, and it never touches your other tabs.

HOW IT WORKS
- The extension talks only to a small companion program on your own computer (127.0.0.1). There is no cloud service, no account and no telemetry.
- Install the companion once: run  npx codex-in-chrome install  in a terminal. Full steps: https://github.com/Sudhanshu5669/codex-in-chrome
- Then ask Codex something like "open example.com and tell me the heading".

WHAT YOU SEE
- A green "Codex" tab group holds every tab the agent uses.
- A visible cursor, highlight and status banner show what the agent is doing.
- Chrome shows its standard "started debugging this browser" bar while agent tabs are open.

PRIVACY
The extension reads a page only when your agent asks it to, only in the Codex tab group, and passes it to the companion on your computer, which hands it to your agent. The developer receives nothing. Source code (MIT): https://github.com/Sudhanshu5669/codex-in-chrome

Not affiliated with, endorsed by or sponsored by OpenAI. "Codex" is a trademark of OpenAI.
```

## Single purpose

```
Let the user's locally running AI coding agent (OpenAI Codex) operate web pages in a dedicated tab group of the user's own Chrome, through a companion program on the same computer.
```

## Permission justifications

| Permission | Justification to paste |
|---|---|
| `debugger` | Needed to send real (trusted) clicks and keystrokes, handle JavaScript dialogs, capture screenshots and record the tab. It is attached only to tabs in the extension's own "Codex" tab group, and ends when those tabs are closed. |
| `tabs` | Needed to open, navigate, list and close tabs in the extension's own tab group. |
| `tabGroups` | Needed to create and label the dedicated "Codex" tab group so agent tabs are separate from the user's tabs. |
| `scripting` | Needed to inject the page-reading helper and the visible cursor overlay into agent tabs. |
| `downloads` | Needed to report the saved file path of a file the agent downloaded, so the agent can find it. |
| `alarms` | Needed to wake the service worker to reconnect to the local companion program after it restarts. |
| Host permission `<all_urls>` | The user can ask the agent to work on any website, so the page helpers must be injectable on any site. They run only in tabs of the "Codex" group. |

## Remote code

```
No. All extension code is included in the package. The extension makes no network requests other than to the local companion program at 127.0.0.1. When the user's agent asks for a JavaScript snippet to be evaluated in a page (a debugging feature), the snippet is supplied by the companion program on the user's own computer.
```

## Data usage disclosures (the "Privacy practices" tab)

Check what the dashboard asks for, and answer from this table:

| Question | Answer |
|---|---|
| Collects personally identifiable information, health, financial, authentication data, personal communications, location, web history, user activity, **website content** | The extension can read website content in agent tabs, but only to pass it to the user's own local program. Declare **Website content** as handled, certify it is not sold or transferred except as needed for the single purpose, and not used for unrelated purposes. |
| Sold to third parties | No |
| Used or transferred for purposes unrelated to the single purpose | No |
| Used or transferred to determine creditworthiness or for lending | No |
| Privacy policy URL | `https://github.com/Sudhanshu5669/codex-in-chrome/blob/main/docs/PRIVACY.md` |

## Graphics

| Asset | File | Notes |
|---|---|---|
| Icon, 128×128 | `extension/icons/icon-128.png` | Already in the package |
| Screenshots, 1280×800 | `docs/store/screenshot-1-fill-form.png`, `docs/store/screenshot-2-result.png` | Real captures from the extension (`node scripts/store-screenshots.mjs`) |
| Small promo tile, 440×280 | not made | Optional; skipped |

## Distribution settings

- Category: Developer Tools (or Productivity).
- Visibility: start with **Unlisted** if you want a shareable install link before a public listing; switch to Public later.
- Regions: all.

## Test instructions for the reviewer

Reviewers can't use the extension without the companion, so give them this in the "Test instructions" box:

```
The extension is the browser half of a two-part tool; it connects to a companion program that the user installs with `npx codex-in-chrome install` (Node 18+; source: https://github.com/Sudhanshu5669/codex-in-chrome). Without the companion the extension is idle and its badge shows "...".

To verify: install Node.js, run `npx codex-in-chrome install --allow-tools`, then in the repository run `node tests/suite.mjs` from the server folder, which starts a throwaway Chrome profile, loads this extension and exercises it against local pages (63 checks). Screenshots in the listing were produced the same way.
```
